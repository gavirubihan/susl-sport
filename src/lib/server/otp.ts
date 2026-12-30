import "server-only";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./firebaseAdmin";
import { rateLimit } from "@/lib/api/rateLimit";
import { ApiError, Errors } from "@/lib/api/errors";
import type { OtpPurpose } from "@/lib/contracts/auth";

export const OTP_TTL_SEC = 600; // 10 minutes
export const OTP_COOLDOWN_SEC = 45;
export const OTP_MAX_PER_HOUR = 5;
export const OTP_MAX_ATTEMPTS = 5;

function hashOtp(code: string, indexNo: string, purpose: OtpPurpose): string {
  const pepper = process.env.OTP_PEPPER;
  if (!pepper) {
    throw Errors.internal("OTP_PEPPER is not configured");
  }
  return createHmac("sha256", pepper).update(`${indexNo}:${purpose}:${code}`).digest("hex");
}

/**
 * Enforces cooldown and hourly OTP limits independently of account existence so
 * `/api/auth/send-otp` does not leak whether an index number is registered.
 */
export async function enforceOtpRateLimits(indexNo: string): Promise<void> {
  await rateLimit(`otp-cd:${indexNo}`, {
    limit: 1,
    windowSec: OTP_COOLDOWN_SEC,
    code: "OTP_COOLDOWN",
  });
  await rateLimit(`otp-hr:${indexNo}`, {
    limit: OTP_MAX_PER_HOUR,
    windowSec: 3600,
    code: "RATE_LIMITED",
  });
}

export async function issueOtp(
  indexNo: string,
  purpose: OtpPurpose,
  opts: { skipRateLimit?: boolean } = {}
): Promise<string> {
  if (!opts.skipRateLimit) {
    await enforceOtpRateLimits(indexNo);
  }

  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  await adminDb.doc(`otpVerifications/${indexNo}`).set({
    otpHash: hashOtp(code, indexNo, purpose),
    purpose,
    attempts: 0,
    expiresAt: Timestamp.fromMillis(Date.now() + OTP_TTL_SEC * 1000),
    createdAt: Timestamp.now(),
  });

  return code; // caller emails it; never log it
}

/**
 * Verifies an OTP inside a Firestore transaction.
 * Returns outcome values instead of throwing inside the transaction so failed
 * attempt increments are committed instead of rolled back.
 */
export async function verifyOtp(
  indexNo: string,
  purpose: OtpPurpose,
  code: string
): Promise<void> {
  const ref = adminDb.doc(`otpVerifications/${indexNo}`);
  const expectedHash = hashOtp(code, indexNo, purpose);

  const result = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const d = snap.exists ? snap.data() : undefined;
    if (!d || d.purpose !== purpose) {
      return { kind: "invalid" as const, left: 0 };
    }
    if (d.expiresAt.toMillis() < Date.now()) {
      return { kind: "expired" as const };
    }
    if (d.attempts >= OTP_MAX_ATTEMPTS) {
      return { kind: "locked" as const };
    }

    const storedBuf = Buffer.from(String(d.otpHash), "hex");
    const expectedBuf = Buffer.from(expectedHash, "hex");
    const ok =
      storedBuf.length === expectedBuf.length && timingSafeEqual(storedBuf, expectedBuf);

    if (!ok) {
      tx.update(ref, { attempts: d.attempts + 1 });
      return { kind: "invalid" as const, left: Math.max(0, OTP_MAX_ATTEMPTS - 1 - d.attempts) };
    }

    tx.delete(ref);
    return { kind: "ok" as const };
  });

  if (result.kind === "expired") {
    throw new ApiError(400, "OTP_EXPIRED", "This code has expired");
  }
  if (result.kind === "locked") {
    throw Errors.tooMany("OTP_LOCKED");
  }
  if (result.kind === "invalid") {
    throw new ApiError(400, "OTP_INVALID", "Invalid code", undefined, {
      attemptsLeft: result.left,
    });
  }
}
