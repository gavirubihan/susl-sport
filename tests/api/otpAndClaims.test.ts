import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Timestamp } from "firebase-admin/firestore";

const docs = new Map<string, Record<string, unknown>>();
const mockRateLimit = vi.fn(async (..._args: unknown[]) => ({ remaining: 4, resetAt: new Date() }));
const mockSetCustomUserClaims = vi.fn(async (..._args: unknown[]) => {});
const mockQueryDocs = vi.fn(async () => ({ docs: [] as Array<{ get: (f: string) => unknown }> }));

vi.mock("@/lib/api/rateLimit", () => ({
  rateLimit: (...args: unknown[]) => mockRateLimit(...args),
}));

vi.mock("@/lib/server/firebaseAdmin", () => ({
  adminAuth: {
    setCustomUserClaims: (...args: unknown[]) => mockSetCustomUserClaims(...args),
  },
  adminDb: {
    doc: (path: string) => ({
      path,
      set: async (data: Record<string, unknown>) => {
        docs.set(path, { ...data });
      },
      get: async () => {
        const data = docs.get(path);
        return {
          exists: data !== undefined,
          data: () => data,
          get: (f: string) => data?.[f],
        };
      },
    }),
    collection: () => ({
      where: () => ({
        where: () => ({
          get: () => mockQueryDocs(),
        }),
      }),
    }),
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>) => {
      const tx = {
        get: async (ref: { path: string }) => {
          const data = docs.get(ref.path);
          return {
            exists: data !== undefined,
            data: () => data,
          };
        },
        update: (ref: { path: string }, patch: Record<string, unknown>) => {
          const existing = docs.get(ref.path) ?? {};
          docs.set(ref.path, { ...existing, ...patch });
        },
        delete: (ref: { path: string }) => {
          docs.delete(ref.path);
        },
      };
      return fn(tx);
    },
  },
}));

import { issueOtp, verifyOtp } from "@/lib/server/otp";
import { syncSportIds } from "@/lib/server/claims";
import { sendOtpEmail, setEmailProvider } from "@/lib/server/email";

describe("lib/server/otp, claims, and email", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    docs.clear();
    mockRateLimit.mockClear();
    mockSetCustomUserClaims.mockClear();
    mockQueryDocs.mockReset();
    process.env.OTP_PEPPER = "super-secret-test-pepper-at-least-32-bytes";
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    setEmailProvider(null);
  });

  it("issues a hashed OTP and verifies it once, deleting the record on success", async () => {
    const code = await issueOtp("22CIS0275", "email_verification");
    expect(code).toMatch(/^\d{6}$/);
    expect(mockRateLimit).toHaveBeenCalledTimes(2);

    const saved = docs.get("otpVerifications/22CIS0275");
    expect(saved).toBeDefined();
    expect(saved?.otpHash).not.toBe(code);
    expect(String(saved?.otpHash)).toMatch(/^[a-f0-9]{64}$/);

    await verifyOtp("22CIS0275", "email_verification", code);
    expect(docs.has("otpVerifications/22CIS0275")).toBe(false);
  });

  it("commits attempt counts on invalid codes and locks out after 5 failures", async () => {
    const code = await issueOtp("22CIS0275", "email_verification");
    const wrong = code === "000000" ? "999999" : "000000";

    for (let i = 1; i <= 5; i++) {
      await expect(verifyOtp("22CIS0275", "email_verification", wrong)).rejects.toMatchObject({
        status: 400,
        code: "OTP_INVALID",
        extra: { attemptsLeft: 5 - i },
      });
      expect(docs.get("otpVerifications/22CIS0275")?.attempts).toBe(i);
    }

    await expect(verifyOtp("22CIS0275", "email_verification", code)).rejects.toMatchObject({
      status: 429,
      code: "OTP_LOCKED",
    });
  });

  it("rejects expired OTP codes with OTP_EXPIRED", async () => {
    const code = await issueOtp("22CIS0275", "password_reset");
    const record = docs.get("otpVerifications/22CIS0275")!;
    docs.set("otpVerifications/22CIS0275", {
      ...record,
      expiresAt: Timestamp.fromMillis(Date.now() - 1000),
    });

    await expect(verifyOtp("22CIS0275", "password_reset", code)).rejects.toMatchObject({
      status: 400,
      code: "OTP_EXPIRED",
    });
  });

  it("syncSportIds sorts active sportIds and writes student claims", async () => {
    docs.set("students/22CIS0275", { uid: "uid-1", status: "active" });
    mockQueryDocs.mockResolvedValueOnce({
      docs: [
        { get: () => "football" },
        { get: () => "badminton" },
      ],
    });

    const sportIds = await syncSportIds("22CIS0275");
    expect(sportIds).toEqual(["badminton", "football"]);
    expect(mockSetCustomUserClaims).toHaveBeenCalledWith("uid-1", {
      role: "student",
      indexNo: "22CIS0275",
      sportIds: ["badminton", "football"],
    });
  });

  it("syncSportIds throws 404 when student does not exist", async () => {
    await expect(syncSportIds("22CIS9999")).rejects.toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
  });

  it("swaps email provider cleanly and wraps send errors as 502 EMAIL_SEND_FAILED", async () => {
    const send = vi.fn(async () => {});
    setEmailProvider({ send });
    await sendOtpEmail("22cis0275@ms.sab.ac.lk", "654321", "email_verification");
    expect(send).toHaveBeenCalledTimes(1);

    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    setEmailProvider({
      send: async () => {
        throw new Error("SMTP connection refused");
      },
    });
    await expect(
      sendOtpEmail("22cis0275@ms.sab.ac.lk", "654321", "password_reset")
    ).rejects.toMatchObject({
      status: 502,
      code: "EMAIL_SEND_FAILED",
    });
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(String(errSpy.mock.calls[0]?.[1] ?? "")).not.toContain("654321");
  });
});
