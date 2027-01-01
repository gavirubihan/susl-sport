import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const students = new Map<string, Record<string, unknown>>();
const mockRateLimit = vi.fn(async (..._args: unknown[]) => ({ remaining: 4, resetAt: new Date() }));
const mockCreateUser = vi.fn(async (..._args: unknown[]) => ({ uid: "new-uid-1" }));
const mockUpdateUser = vi.fn(async (..._args: unknown[]) => ({}));
const mockDeleteUser = vi.fn(async (..._args: unknown[]) => {});
const mockRevokeRefreshTokens = vi.fn(async (..._args: unknown[]) => {});
const mockIssueOtp = vi.fn(async (..._args: unknown[]) => "123456");
const mockVerifyOtp = vi.fn(async (..._args: unknown[]) => {});
const mockEnforceOtpRateLimits = vi.fn(async (..._args: unknown[]) => {});
const mockSendOtpEmail = vi.fn(async (..._args: unknown[]) => {});
const mockSetStudentClaims = vi.fn(async (..._args: unknown[]) => {});
const mockRequireUser = vi.fn(async (..._args: unknown[]) => ({
  uid: "stu-uid-1",
  role: "student" as const,
  indexNo: "22CIS0275",
  sportIds: [],
}));

let failNextStudentSet = false;

vi.mock("@/lib/api/rateLimit", () => ({
  getClientIp: () => "127.0.0.1",
  rateLimit: (...args: unknown[]) => mockRateLimit(...args),
}));

vi.mock("@/lib/server/auth", () => ({
  requireUser: (...args: unknown[]) => mockRequireUser(...args),
}));

vi.mock("@/lib/server/otp", () => ({
  OTP_TTL_SEC: 600,
  OTP_COOLDOWN_SEC: 45,
  enforceOtpRateLimits: (...args: unknown[]) => mockEnforceOtpRateLimits(...args),
  issueOtp: (...args: unknown[]) => mockIssueOtp(...args),
  verifyOtp: (...args: unknown[]) => mockVerifyOtp(...args),
}));

vi.mock("@/lib/server/email", () => ({
  sendOtpEmail: (...args: unknown[]) => mockSendOtpEmail(...args),
}));

vi.mock("@/lib/server/claims", () => ({
  setStudentClaims: (...args: unknown[]) => mockSetStudentClaims(...args),
}));

vi.mock("@/lib/server/firebaseAdmin", () => ({
  adminAuth: {
    createUser: (...args: unknown[]) => mockCreateUser(...args),
    updateUser: (...args: unknown[]) => mockUpdateUser(...args),
    deleteUser: (...args: unknown[]) => mockDeleteUser(...args),
    revokeRefreshTokens: (...args: unknown[]) => mockRevokeRefreshTokens(...args),
  },
  adminDb: {
    doc: (path: string) => ({
      path,
      get: async () => {
        const data = students.get(path);
        return {
          exists: data !== undefined,
          id: path.split("/")[1],
          data: () => data,
          get: (field: string) => data?.[field],
        };
      },
      set: async (data: Record<string, unknown>) => {
        if (failNextStudentSet) {
          failNextStudentSet = false;
          throw new Error("Simulated Firestore write failure");
        }
        students.set(path, { ...data });
      },
      update: async (patch: Record<string, unknown>) => {
        const existing = students.get(path) ?? {};
        students.set(path, { ...existing, ...patch });
      },
    }),
    collection: (name: string) => ({
      where: (field: string, _op: string, value: unknown) => ({
        limit: () => ({
          get: async () => {
            const matched = [...students.entries()]
              .filter(([path, data]) => path.startsWith(`${name}/`) && data[field] === value)
              .map(([path, data]) => ({
                id: path.split("/")[1],
                data: () => data,
                get: (f: string) => data[f],
              }));
            return { docs: matched };
          },
        }),
      }),
    }),
  },
}));

import { POST as registerPOST } from "@/app/api/auth/register/route";
import { POST as sendOtpPOST } from "@/app/api/auth/send-otp/route";
import { POST as verifyOtpPOST } from "@/app/api/auth/verify-otp/route";
import { POST as logoutAllPOST } from "@/app/api/auth/logout-all/route";

const emptyCtx = { params: Promise.resolve({}) };

function makeReq(url: string, body?: unknown) {
  return new NextRequest(url, {
    method: "POST",
    headers: body !== undefined ? { "content-type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

const validRegisterBody = {
  fullName: "Kasun Perera",
  indexNo: "22cis0275",
  dob: "2002-05-10",
  faculty: "Faculty of Computing",
  gender: "Male",
  universityEmail: "22cis0275@ms.sab.ac.lk",
  phone: "771234567",
  password: "Password1",
};

describe("Auth API routes", () => {
  beforeEach(() => {
    students.clear();
    failNextStudentSet = false;
    mockRateLimit.mockClear();
    mockCreateUser.mockClear();
    mockUpdateUser.mockClear();
    mockDeleteUser.mockClear();
    mockRevokeRefreshTokens.mockClear();
    mockIssueOtp.mockClear();
    mockVerifyOtp.mockClear();
    mockEnforceOtpRateLimits.mockClear();
    mockSendOtpEmail.mockClear();
    mockSetStudentClaims.mockClear();
    mockRequireUser.mockClear();
  });

  it("POST /api/auth/register creates pending student, issues OTP, and returns 201", async () => {
    const res = await registerPOST(
      makeReq("http://localhost:4000/api/auth/register", validRegisterBody),
      emptyCtx
    );
    expect(res.status).toBe(201);
    const json = await res.json();
    expect(json).toEqual({
      ok: true,
      data: {
        indexNo: "22CIS0275",
        maskedEmail: "22***75@ms.sab.ac.lk",
        otpExpiresInSec: 600,
        resendAfterSec: 45,
      },
    });
    expect(mockCreateUser).toHaveBeenCalledTimes(1);
    expect(mockIssueOtp).toHaveBeenCalledWith("22CIS0275", "email_verification");
    expect(mockSendOtpEmail).toHaveBeenCalledWith(
      "22cis0275@ms.sab.ac.lk",
      "123456",
      "email_verification"
    );
    expect(students.get("students/22CIS0275")?.status).toBe("pending_verification");
    expect(students.get("students/22CIS0275")?.faculty).toBe("Faculty of Computing");
  });

  it("POST /api/auth/register rolls back Auth user if Firestore write fails", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    failNextStudentSet = true;
    const res = await registerPOST(
      makeReq("http://localhost:4000/api/auth/register", validRegisterBody),
      emptyCtx
    );
    expect(res.status).toBe(500);
    expect(mockDeleteUser).toHaveBeenCalledWith("new-uid-1");
    expect(errSpy).toHaveBeenCalledTimes(1);
  });

  it("POST /api/auth/register returns 409 for active index or email held by another student", async () => {
    students.set("students/22CIS0275", {
      uid: "u1",
      status: "active",
      universityEmail: "22cis0275@ms.sab.ac.lk",
    });
    const dupIndex = await registerPOST(
      makeReq("http://localhost:4000/api/auth/register", validRegisterBody),
      emptyCtx
    );
    expect(dupIndex.status).toBe(409);
    expect((await dupIndex.json()).error.code).toBe("INDEX_ALREADY_REGISTERED");

    students.clear();
    students.set("students/22CIS0001", {
      uid: "u-other",
      status: "active",
      universityEmail: "kasun@geo.sab.ac.lk",
    });
    const dupEmail = await registerPOST(
      makeReq("http://localhost:4000/api/auth/register", {
        ...validRegisterBody,
        universityEmail: "kasun@geo.sab.ac.lk",
      }),
      emptyCtx
    );
    expect(dupEmail.status).toBe(409);
    expect((await dupEmail.json()).error.code).toBe("EMAIL_IN_USE");
  });

  it("POST /api/auth/register updates existing pending account instead of failing", async () => {
    students.set("students/22CIS0275", {
      uid: "pending-uid-1",
      status: "pending_verification",
      universityEmail: "22cis0275@ms.sab.ac.lk",
    });
    const res = await registerPOST(
      makeReq("http://localhost:4000/api/auth/register", {
        ...validRegisterBody,
        faculty: "Faculty of Applied Sciences",
      }),
      emptyCtx
    );
    expect(res.status).toBe(201);
    expect(mockCreateUser).not.toHaveBeenCalled();
    expect(students.get("students/22CIS0275")?.faculty).toBe("Faculty of Applied Sciences");
    expect(mockUpdateUser).toHaveBeenCalledWith("pending-uid-1", {
      email: "22cis0275@students.portal.internal",
      password: "Password1",
      displayName: "Kasun Perera",
    });
  });

  it("POST /api/auth/send-otp always returns 200 without revealing existence", async () => {
    const unknownRes = await sendOtpPOST(
      makeReq("http://localhost:4000/api/auth/send-otp", {
        indexNo: "22CIS9999",
        purpose: "password_reset",
      }),
      emptyCtx
    );
    expect(unknownRes.status).toBe(200);
    expect(await unknownRes.json()).toEqual({ ok: true, data: { resendAfterSec: 45 } });
    expect(mockEnforceOtpRateLimits).toHaveBeenCalledWith("22CIS9999");
    expect(mockIssueOtp).not.toHaveBeenCalled();

    students.set("students/22CIS0275", {
      uid: "u1",
      status: "active",
      universityEmail: "22cis0275@ms.sab.ac.lk",
    });
    const activeRes = await sendOtpPOST(
      makeReq("http://localhost:4000/api/auth/send-otp", {
        indexNo: "22CIS0275",
        purpose: "password_reset",
      }),
      emptyCtx
    );
    expect(activeRes.status).toBe(200);
    expect(mockIssueOtp).toHaveBeenCalledWith("22CIS0275", "password_reset", {
      skipRateLimit: true,
    });
    expect(mockSendOtpEmail).toHaveBeenCalledTimes(1);
  });

  it("POST /api/auth/verify-otp activates student on email_verification and sets claims", async () => {
    students.set("students/22CIS0275", {
      uid: "u1",
      status: "pending_verification",
    });
    const res = await verifyOtpPOST(
      makeReq("http://localhost:4000/api/auth/verify-otp", {
        indexNo: "22CIS0275",
        purpose: "email_verification",
        code: "123456",
      }),
      emptyCtx
    );
    expect(res.status).toBe(200);
    expect(students.get("students/22CIS0275")?.status).toBe("active");
    expect(students.get("students/22CIS0275")?.emailVerified).toBe(true);
    expect(mockSetStudentClaims).toHaveBeenCalledWith("u1", "22CIS0275", []);
  });

  it("POST /api/auth/verify-otp updates password and revokes tokens on password_reset", async () => {
    students.set("students/22CIS0275", {
      uid: "u1",
      status: "active",
    });
    const res = await verifyOtpPOST(
      makeReq("http://localhost:4000/api/auth/verify-otp", {
        indexNo: "22CIS0275",
        purpose: "password_reset",
        code: "123456",
        newPassword: "NewPassword1",
      }),
      emptyCtx
    );
    expect(res.status).toBe(200);
    expect(mockUpdateUser).toHaveBeenCalledWith("u1", { password: "NewPassword1" });
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith("u1");
  });

  it("POST /api/auth/verify-otp blocks suspended or invalid status transitions", async () => {
    students.set("students/22CIS0275", {
      uid: "u1",
      status: "suspended",
    });
    const verifyRes = await verifyOtpPOST(
      makeReq("http://localhost:4000/api/auth/verify-otp", {
        indexNo: "22CIS0275",
        purpose: "email_verification",
        code: "123456",
      }),
      emptyCtx
    );
    expect(verifyRes.status).toBe(403);

    const resetRes = await verifyOtpPOST(
      makeReq("http://localhost:4000/api/auth/verify-otp", {
        indexNo: "22CIS0275",
        purpose: "password_reset",
        code: "123456",
        newPassword: "NewPassword1",
      }),
      emptyCtx
    );
    expect(resetRes.status).toBe(403);
  });

  it("POST /api/auth/logout-all revokes refresh tokens for caller", async () => {
    const res = await logoutAllPOST(
      makeReq("http://localhost:4000/api/auth/logout-all"),
      emptyCtx
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, data: { revoked: true } });
    expect(mockRequireUser).toHaveBeenCalledWith(expect.any(Request), { checkRevoked: true });
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith("stu-uid-1");
  });
});
