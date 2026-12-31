import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api/errors";

const mockVerifyIdToken = vi.fn();
const mockGetDoc = vi.fn();
const mockDoc = vi.fn((path: string) => ({
  get: () => mockGetDoc(path),
}));

vi.mock("@/lib/server/firebaseAdmin", () => ({
  adminAuth: {
    verifyIdToken: (...args: unknown[]) => mockVerifyIdToken(...args),
  },
  adminDb: {
    doc: (path: string) => mockDoc(path),
  },
}));

import {
  requireActiveStudent,
  requireAdminOf,
  requireSuperAdmin,
  requireUser,
} from "@/lib/server/auth";

function makeReq(authHeader?: string) {
  return new Request("http://localhost:4000/api/test", {
    headers: authHeader ? { authorization: authHeader } : undefined,
  });
}

function snap(data?: Record<string, unknown>) {
  return {
    exists: data !== undefined,
    get: (field: string) => data?.[field],
  };
}

describe("lib/server/auth", () => {
  beforeEach(() => {
    mockVerifyIdToken.mockReset();
    mockGetDoc.mockReset();
  });

  it("throws 401 when Authorization header is missing or malformed", async () => {
    await expect(requireUser(makeReq())).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHENTICATED",
    });
    await expect(requireUser(makeReq("Basic abc"))).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHENTICATED",
    });
  });

  it("throws 401 when verifyIdToken rejects", async () => {
    mockVerifyIdToken.mockRejectedValueOnce(new Error("expired"));
    await expect(requireUser(makeReq("Bearer bad-token"))).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHENTICATED",
    });
  });

  it("throws 403 when token has no role claim (unverified student)", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({ uid: "u1" });
    await expect(requireUser(makeReq("Bearer tok"))).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it("throws 403 when role does not match required role", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({
      uid: "u1",
      role: "student",
      indexNo: "22CIS0001",
      sportIds: [],
    });
    await expect(requireUser(makeReq("Bearer tok"), { role: "superAdmin" })).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it("returns parsed caller for valid student token", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({
      uid: "u1",
      role: "student",
      indexNo: "22CIS0001",
      sportIds: ["football"],
    });
    const caller = await requireUser(makeReq("Bearer tok"), {
      role: "student",
      checkRevoked: true,
    });
    expect(mockVerifyIdToken).toHaveBeenCalledWith("tok", true);
    expect(caller).toEqual({
      uid: "u1",
      role: "student",
      indexNo: "22CIS0001",
      sportIds: ["football"],
    });
  });

  it("requireSuperAdmin rejects inactive or missing staff records", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({ uid: "sa-1", role: "superAdmin" });
    mockGetDoc.mockResolvedValueOnce(snap({ status: "inactive" }));
    await expect(requireSuperAdmin(makeReq("Bearer tok"))).rejects.toBeInstanceOf(ApiError);

    mockVerifyIdToken.mockResolvedValueOnce({ uid: "sa-1", role: "superAdmin" });
    mockGetDoc.mockResolvedValueOnce(snap(undefined));
    await expect(requireSuperAdmin(makeReq("Bearer tok"))).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it("requireSuperAdmin allows active superAdmin", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({ uid: "sa-1", role: "superAdmin" });
    mockGetDoc.mockResolvedValueOnce(snap({ status: "active" }));
    const caller = await requireSuperAdmin(makeReq("Bearer tok"));
    expect(mockDoc).toHaveBeenCalledWith("superAdmins/sa-1");
    expect(caller.role).toBe("superAdmin");
  });

  it("requireActiveStudent allows active student and denies suspended student", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({
      uid: "u1",
      role: "student",
      indexNo: "22CIS0275",
      sportIds: [],
    });
    mockGetDoc.mockResolvedValueOnce(snap({ status: "active" }));
    const ok = await requireActiveStudent(makeReq("Bearer tok"));
    expect(ok.indexNo).toBe("22CIS0275");
    expect(mockDoc).toHaveBeenCalledWith("students/22CIS0275");

    mockVerifyIdToken.mockResolvedValueOnce({
      uid: "u1",
      role: "student",
      indexNo: "22CIS0275",
      sportIds: [],
    });
    mockGetDoc.mockResolvedValueOnce(snap({ status: "suspended" }));
    await expect(requireActiveStudent(makeReq("Bearer tok"))).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it("requireAdminOf denies revoked sportAdmin even when token still carries claim", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({
      uid: "u1",
      role: "student",
      indexNo: "22CIS0275",
      sportIds: ["football"],
    });
    mockGetDoc.mockImplementation(async (path: string) => {
      if (path === "students/22CIS0275") return snap({ status: "active" });
      if (path === "adminAssignments/22CIS0275_football") return snap({ status: "revoked" });
      return snap(undefined);
    });
    await expect(requireAdminOf(makeReq("Bearer tok"), "football")).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
    expect(mockDoc).toHaveBeenCalledWith("adminAssignments/22CIS0275_football");
  });

  it("requireAdminOf denies suspended student even when assignment is active", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({
      uid: "u1",
      role: "student",
      indexNo: "22CIS0275",
      sportIds: ["football"],
    });
    mockGetDoc.mockImplementation(async (path: string) => {
      if (path === "students/22CIS0275") return snap({ status: "suspended" });
      if (path === "adminAssignments/22CIS0275_football") return snap({ status: "active" });
      return snap(undefined);
    });
    await expect(requireAdminOf(makeReq("Bearer tok"), "football")).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
  });

  it("requireAdminOf allows active sportAdmin for assigned sport", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({
      uid: "u1",
      role: "student",
      indexNo: "22CIS0275",
      sportIds: ["football"],
    });
    mockGetDoc.mockImplementation(async (path: string) => {
      if (path === "students/22CIS0275") return snap({ status: "active" });
      if (path === "adminAssignments/22CIS0275_football") return snap({ status: "active" });
      return snap(undefined);
    });
    const caller = await requireAdminOf(makeReq("Bearer tok"), "football");
    expect(caller.indexNo).toBe("22CIS0275");
  });

  it("requireAdminOf denies sportAdmin for unassigned sport without hitting Firestore", async () => {
    mockVerifyIdToken.mockResolvedValueOnce({
      uid: "u1",
      role: "student",
      indexNo: "22CIS0275",
      sportIds: ["football"],
    });
    await expect(requireAdminOf(makeReq("Bearer tok"), "badminton")).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
    expect(mockGetDoc).not.toHaveBeenCalled();
  });
});
