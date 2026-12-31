import "server-only";
import { createHash } from "node:crypto";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "@/lib/server/firebaseAdmin";
import { Errors } from "./errors";

export type RateLimitOptions = {
  limit: number;
  windowSec: number;
  code?: string;
};

export function getClientIp(req: Request): string {
  const vercelForwarded = req.headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    const first = vercelForwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return "unknown";
}

/**
 * Firestore-backed fixed-window rate limiter.
 * Counters live in server-only `rateLimits/{sha256(key)}` documents with `expiresAt`
 * configured for a Firestore TTL policy.
 */
export async function rateLimit(
  key: string,
  opts: RateLimitOptions
): Promise<{ remaining: number; resetAt: Date }> {
  const hash = createHash("sha256").update(key).digest("hex");
  const ref = adminDb.doc(`rateLimits/${hash}`);
  const nowMs = Date.now();
  const windowMs = opts.windowSec * 1000;

  const result = await adminDb.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    const data = snap.exists ? snap.data() : undefined;
    const expiresAtMs =
      data?.expiresAt && typeof data.expiresAt.toMillis === "function"
        ? data.expiresAt.toMillis()
        : 0;

    if (!data || expiresAtMs <= nowMs) {
      const nextExpiresMs = nowMs + windowMs;
      tx.set(ref, {
        count: 1,
        windowStart: Timestamp.fromMillis(nowMs),
        expiresAt: Timestamp.fromMillis(nextExpiresMs),
      });
      return {
        allowed: true as const,
        remaining: Math.max(0, opts.limit - 1),
        resetAtMs: nextExpiresMs,
      };
    }

    const currentCount = typeof data.count === "number" ? data.count : 0;
    if (currentCount >= opts.limit) {
      return {
        allowed: false as const,
        retryAfterSec: Math.max(1, Math.ceil((expiresAtMs - nowMs) / 1000)),
        resetAtMs: expiresAtMs,
      };
    }

    const nextCount = currentCount + 1;
    tx.update(ref, { count: nextCount });
    return {
      allowed: true as const,
      remaining: Math.max(0, opts.limit - nextCount),
      resetAtMs: expiresAtMs,
    };
  });

  if (!result.allowed) {
    throw Errors.tooMany(opts.code ?? "RATE_LIMITED", result.retryAfterSec);
  }

  return { remaining: result.remaining, resetAt: new Date(result.resetAtMs) };
}
