import { beforeEach, describe, expect, it, vi } from "vitest";
import { Timestamp } from "firebase-admin/firestore";

const store = new Map<string, Record<string, unknown>>();

vi.mock("@/lib/server/firebaseAdmin", () => ({
  adminDb: {
    doc: (path: string) => ({ path }),
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>) => {
      const tx = {
        get: async (ref: { path: string }) => {
          const data = store.get(ref.path);
          return {
            exists: data !== undefined,
            data: () => data,
          };
        },
        set: (ref: { path: string }, data: Record<string, unknown>) => {
          store.set(ref.path, { ...data });
        },
        update: (ref: { path: string }, patch: Record<string, unknown>) => {
          const existing = store.get(ref.path) ?? {};
          store.set(ref.path, { ...existing, ...patch });
        },
      };
      return fn(tx);
    },
  },
}));

import { getClientIp, rateLimit } from "@/lib/api/rateLimit";

describe("lib/api/rateLimit", () => {
  beforeEach(() => {
    store.clear();
  });

  it("creates a hashed counter doc and decrements remaining count", async () => {
    const first = await rateLimit("otp-hr:22CIS0001", { limit: 2, windowSec: 60 });
    expect(first.remaining).toBe(1);
    const keys = [...store.keys()];
    expect(keys).toHaveLength(1);
    expect(keys[0]).toMatch(/^rateLimits\/[a-f0-9]{64}$/);
    expect(keys[0]).not.toContain("22CIS0001");

    const second = await rateLimit("otp-hr:22CIS0001", { limit: 2, windowSec: 60 });
    expect(second.remaining).toBe(0);
  });

  it("throws 429 RATE_LIMITED with retryAfterSec once limit is reached", async () => {
    await rateLimit("reg:1.2.3.4", { limit: 1, windowSec: 60 });
    await expect(
      rateLimit("reg:1.2.3.4", { limit: 1, windowSec: 60, code: "OTP_COOLDOWN" })
    ).rejects.toMatchObject({
      status: 429,
      code: "OTP_COOLDOWN",
      extra: { retryAfterSec: expect.any(Number) },
    });
  });

  it("resets the counter once the window expires", async () => {
    await rateLimit("reset:key", { limit: 1, windowSec: 10 });
    const [docKey] = [...store.keys()];
    store.set(docKey, {
      count: 1,
      windowStart: Timestamp.fromMillis(Date.now() - 20_000),
      expiresAt: Timestamp.fromMillis(Date.now() - 1000),
    });

    const result = await rateLimit("reset:key", { limit: 2, windowSec: 60 });
    expect(result.remaining).toBe(1);
  });

  it("extracts client IP preferring x-vercel-forwarded-for, then x-real-ip, then x-forwarded-for", () => {
    expect(
      getClientIp(
        new Request("http://localhost", {
          headers: {
            "x-vercel-forwarded-for": "192.0.2.5, 10.0.0.1",
            "x-real-ip": "198.51.100.7",
            "x-forwarded-for": "203.0.113.10, 10.0.0.1",
          },
        })
      )
    ).toBe("192.0.2.5");

    expect(
      getClientIp(
        new Request("http://localhost", {
          headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1" },
        })
      )
    ).toBe("203.0.113.10");

    expect(
      getClientIp(
        new Request("http://localhost", {
          headers: { "x-real-ip": "198.51.100.7" },
        })
      )
    ).toBe("198.51.100.7");

    expect(getClientIp(new Request("http://localhost"))).toBe("unknown");
  });
});
