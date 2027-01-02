import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Errors } from "@/lib/api/errors";

const dbStore = new Map<string, Record<string, unknown>>();
let mockDecodedToken: Record<string, unknown> = {
  uid: "adm-ath",
  role: "student",
  indexNo: "22CIS0001",
  sportIds: ["athletics"],
};
const mockRateLimit = vi.fn(async (..._args: unknown[]) => ({
  remaining: 59,
  resetAt: new Date(),
}));

vi.mock("@/lib/api/rateLimit", () => ({
  rateLimit: (...args: unknown[]) => mockRateLimit(...args),
}));

vi.mock("@/lib/server/firebaseAdmin", () => ({
  adminAuth: {
    verifyIdToken: async () => mockDecodedToken,
  },
  adminDb: {
    doc: (path: string) => ({
      path,
      id: path.split("/").pop()!,
      get: async () => {
        const data = dbStore.get(path);
        return {
          exists: data !== undefined,
          id: path.split("/").pop()!,
          data: () => data,
          get: (field: string) => data?.[field],
        };
      },
      update: async (patch: Record<string, unknown>) => {
        const existing = dbStore.get(path);
        if (!existing) throw Errors.notFound("Document");
        dbStore.set(path, { ...existing, ...patch });
      },
    }),
  },
}));

import { POST } from "@/app/api/registrations/gender/route";

const emptyCtx = { params: Promise.resolve({}) };

function makeReq(body: unknown, token: string | null = "valid-token") {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers.authorization = `Bearer ${token}`;
  return new NextRequest("http://localhost:4000/api/registrations/gender", {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
}

describe("POST /api/registrations/gender", () => {
  beforeEach(() => {
    dbStore.clear();
    mockRateLimit.mockClear();
    mockDecodedToken = {
      uid: "adm-ath",
      role: "student",
      indexNo: "22CIS0001",
      sportIds: ["athletics"],
    };

    dbStore.set("students/22CIS0001", { status: "active", gender: "Male" });
    dbStore.set("adminAssignments/22CIS0001_athletics", {
      indexNo: "22CIS0001",
      sportId: "athletics",
      status: "active",
    });
    dbStore.set("superAdmins/sa-1", { status: "active" });

    dbStore.set("students/22CIS0310", {
      status: "active",
      gender: "Female",
      faculty: "Faculty of Computing",
      otherEmail: "private@gmail.com",
      universityEmail: "22cis0310@ms.sab.ac.lk",
      fullName: "Moksha",
    });
    dbStore.set("registrations/22CIS0310_athletics", {
      indexNo: "22CIS0310",
      sportId: "athletics",
      studentUid: "stu-310",
      status: "active",
    });
  });

  it("authenticates before parsing body so unauthenticated requests return 401", async () => {
    const res = await POST(makeReq({ invalid: true }, null), emptyCtx);
    expect(res.status).toBe(401);
    expect(mockRateLimit).not.toHaveBeenCalled();
  });

  it("allows an active Sport Admin to sync and return only gender and faculty (no otherEmail)", async () => {
    const res = await POST(makeReq({ sportId: "athletics", indexNo: "22cis0310" }), emptyCtx);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({
      ok: true,
      data: {
        gender: "Female",
        faculty: "Faculty of Computing",
      },
    });
    expect("otherEmail" in json.data).toBe(false);
    expect("universityEmail" in json.data).toBe(false);
    expect(mockRateLimit).toHaveBeenCalledTimes(1);
    expect(dbStore.get("registrations/22CIS0310_athletics")?.gender).toBe("Female");
    expect(dbStore.get("registrations/22CIS0310_athletics")?.faculty).toBe("Faculty of Computing");
  });

  it("allows an active Super Admin to sync student details", async () => {
    mockDecodedToken = { uid: "sa-1", role: "superAdmin" };
    const res = await POST(makeReq({ sportId: "athletics", indexNo: "22CIS0310" }), emptyCtx);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      ok: true,
      data: {
        gender: "Female",
        faculty: "Faculty of Computing",
      },
    });
  });

  it("rejects an admin of another sport or revoked admin with 403", async () => {
    mockDecodedToken = {
      uid: "adm-fb",
      role: "student",
      indexNo: "22CIS0002",
      sportIds: ["football"],
    };
    dbStore.set("students/22CIS0002", { status: "active" });
    dbStore.set("adminAssignments/22CIS0002_football", { status: "active" });

    const otherSportRes = await POST(
      makeReq({ sportId: "athletics", indexNo: "22CIS0310" }),
      emptyCtx
    );
    expect(otherSportRes.status).toBe(403);

    mockDecodedToken = {
      uid: "adm-ath",
      role: "student",
      indexNo: "22CIS0001",
      sportIds: ["athletics"],
    };
    dbStore.set("adminAssignments/22CIS0001_athletics", { status: "revoked" });

    const revokedRes = await POST(
      makeReq({ sportId: "athletics", indexNo: "22CIS0310" }),
      emptyCtx
    );
    expect(revokedRes.status).toBe(403);
  });

  it("returns 429 when rate limited", async () => {
    mockRateLimit.mockRejectedValueOnce(Errors.tooMany("RATE_LIMITED", 30));
    const res = await POST(makeReq({ sportId: "athletics", indexNo: "22CIS0310" }), emptyCtx);
    expect(res.status).toBe(429);
  });

  it("returns 404 when the student has no active registration for that sport", async () => {
    dbStore.set("registrations/22CIS0310_athletics", {
      indexNo: "22CIS0310",
      sportId: "athletics",
      status: "cancelled",
    });

    const res = await POST(makeReq({ sportId: "athletics", indexNo: "22CIS0310" }), emptyCtx);
    expect(res.status).toBe(404);
  });

  it("returns null without defaulting to Male when gender is missing or invalid", async () => {
    dbStore.set("students/22CIS0310", { status: "active" });
    const missingRes = await POST(
      makeReq({ sportId: "athletics", indexNo: "22CIS0310" }),
      emptyCtx
    );
    expect(missingRes.status).toBe(200);
    expect(await missingRes.json()).toEqual({
      ok: true,
      data: { gender: null, faculty: null },
    });
  });
});
