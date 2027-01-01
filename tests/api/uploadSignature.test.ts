import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Errors } from "@/lib/api/errors";

const mockRequireActiveStudent = vi.fn(async (..._args: unknown[]) => ({
  uid: "u1",
  role: "student" as const,
  indexNo: "22CIS0275",
  sportIds: [] as string[],
}));
const mockRequireAdminOf = vi.fn(async (..._args: unknown[]) => ({
  uid: "u1",
  role: "student" as const,
  indexNo: "22CIS0275",
  sportIds: ["football"],
}));

vi.mock("@/lib/server/auth", () => ({
  requireActiveStudent: (...args: unknown[]) => mockRequireActiveStudent(...args),
  requireAdminOf: (...args: unknown[]) => mockRequireAdminOf(...args),
}));

import { POST } from "@/app/api/upload-signature/route";

function makeReq(body: unknown) {
  return new NextRequest("http://localhost:4000/api/upload-signature", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const emptyCtx = { params: Promise.resolve({}) };

describe("POST /api/upload-signature", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    mockRequireActiveStudent.mockReset();
    mockRequireAdminOf.mockReset();
    process.env.CLOUDINARY_CLOUD_NAME = "demo-cloud";
    process.env.CLOUDINARY_API_KEY = "123456";
    process.env.CLOUDINARY_API_SECRET = "test-secret";
    delete process.env.CLOUDINARY_UPLOAD_PRESET;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("signs profile-photo uploads into profiles/{indexNo} with deterministic SHA-1 signature", async () => {
    mockRequireActiveStudent.mockResolvedValueOnce({
      uid: "u1",
      role: "student",
      indexNo: "22CIS0275",
      sportIds: [],
    });

    const res = await POST(makeReq({ purpose: "profile-photo" }), emptyCtx);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.data.folder).toBe("profiles/22CIS0275");
    expect(json.data.allowedFormats).toEqual(["webp"]);
    expect(json.data.format).toBe("webp");

    const expectedSig = createHash("sha1")
      .update(
        `allowed_formats=webp&folder=profiles/22CIS0275&format=webp&timestamp=${json.data.timestamp}test-secret`
      )
      .digest("hex");
    expect(json.data.signature).toBe(expectedSig);
    expect(mockRequireActiveStudent).toHaveBeenCalledWith(expect.any(Request));

    mockRequireActiveStudent.mockRejectedValueOnce(Errors.forbidden());
    const suspendedRes = await POST(makeReq({ purpose: "profile-photo" }), emptyCtx);
    expect(suspendedRes.status).toBe(403);
  });

  it("requires sportId for sport uploads and rejects invalid slugs", async () => {
    const missing = await POST(makeReq({ purpose: "sport-cover" }), emptyCtx);
    expect(missing.status).toBe(400);
    expect((await missing.json()).error.code).toBe("VALIDATION_ERROR");

    const invalidSlug = await POST(makeReq({ purpose: "sport-cover", sportId: "bad_slug" }), emptyCtx);
    expect(invalidSlug.status).toBe(400);
    expect((await invalidSlug.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("builds server folder per sport purpose and enforces requireAdminOf", async () => {
    mockRequireAdminOf.mockResolvedValueOnce({
      uid: "u1",
      role: "student",
      indexNo: "22CIS0275",
      sportIds: ["football"],
    });
    const okRes = await POST(makeReq({ purpose: "event-post", sportId: "football" }), emptyCtx);
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.data.folder).toBe("sports/football/events");
    expect(mockRequireAdminOf).toHaveBeenCalledWith(expect.any(Request), "football");

    mockRequireAdminOf.mockRejectedValueOnce(Errors.forbidden());
    const denyRes = await POST(makeReq({ purpose: "sport-gallery", sportId: "badminton" }), emptyCtx);
    expect(denyRes.status).toBe(403);
    expect((await denyRes.json()).error.code).toBe("FORBIDDEN");
  });

  it("supports sport-logo uploads into sports/{sportId}/logo with WebP signature enforcement", async () => {
    mockRequireAdminOf.mockResolvedValueOnce({
      uid: "u1",
      role: "student",
      indexNo: "22CIS0275",
      sportIds: ["football"],
    });
    const res = await POST(makeReq({ purpose: "sport-logo", sportId: "football" }), emptyCtx);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data.folder).toBe("sports/football/logo");
    expect(json.data.allowedFormats).toEqual(["webp"]);
    expect(json.data.format).toBe("webp");

    const expectedSig = createHash("sha1")
      .update(
        `allowed_formats=webp&folder=sports/football/logo&format=webp&timestamp=${json.data.timestamp}test-secret`
      )
      .digest("hex");
    expect(json.data.signature).toBe(expectedSig);
    expect(mockRequireAdminOf).toHaveBeenCalledWith(expect.any(Request), "football");
  });

  it("builds firestore.rules and firestore.indexes.json properly", () => {
    if (existsSync("firestore.rules")) {
      const rules = readFileSync("firestore.rules", "utf8");
      expect(rules).toContain("rules_version = '2';");
      expect(rules).toContain("function isAdminOf(sportId)");
      expect(rules).toContain("rateLimits.rules");
    }
    if (existsSync("firestore.indexes.json")) {
      const idx = JSON.parse(readFileSync("firestore.indexes.json", "utf8"));
      expect(Array.isArray(idx.indexes)).toBe(true);
      expect(Array.isArray(idx.fieldOverrides)).toBe(true);
    }
  });
});
