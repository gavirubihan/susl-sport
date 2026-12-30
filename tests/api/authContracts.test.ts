import { describe, expect, it } from "vitest";
import {
  maskEmail,
  registerRequestSchema,
  sendOtpRequestSchema,
  studentProfilePatchSchema,
  toSyntheticEmail,
  verifyOtpRequestSchema,
} from "@/lib/contracts/auth";

describe("lib/contracts/auth", () => {
  const validRegister = {
    fullName: "Kasun Perera",
    indexNo: "22cis0275",
    dob: "2002-05-10",
    gender: "Male",
    universityEmail: "22CIS0275@MS.SAB.AC.LK",
    otherEmail: "",
    phone: "77 123-4567",
    password: "Password1",
  };

  it("normalizes indexNo, emails, phone, and accepts matching @ms.sab.ac.lk email", () => {
    const parsed = registerRequestSchema.parse(validRegister);
    expect(parsed.indexNo).toBe("22CIS0275");
    expect(parsed.universityEmail).toBe("22cis0275@ms.sab.ac.lk");
    expect(parsed.otherEmail).toBeNull();
    expect(parsed.phone).toBe("771234567");
  });

  it("rejects mismatched @ms.sab.ac.lk local-part (anti-squatting rule)", () => {
    const res = registerRequestSchema.safeParse({
      ...validRegister,
      universityEmail: "22cis9999@ms.sab.ac.lk",
    });
    expect(res.success).toBe(false);
  });

  it("accepts non-ms sab.ac.lk subdomains", () => {
    const res = registerRequestSchema.safeParse({
      ...validRegister,
      universityEmail: "kasun.p@geo.sab.ac.lk",
    });
    expect(res.success).toBe(true);
  });

  it("rejects non-sab.ac.lk emails, future DOB, invalid calendar dates, and weak passwords", () => {
    expect(
      registerRequestSchema.safeParse({ ...validRegister, universityEmail: "kasun@gmail.com" })
        .success
    ).toBe(false);
    expect(
      registerRequestSchema.safeParse({ ...validRegister, dob: "2099-01-01" }).success
    ).toBe(false);
    expect(
      registerRequestSchema.safeParse({ ...validRegister, dob: "2002-02-30" }).success
    ).toBe(false);
    expect(
      registerRequestSchema.safeParse({ ...validRegister, password: "alllowercaseletters" })
        .success
    ).toBe(false);
    expect(
      registerRequestSchema.safeParse({ ...validRegister, phone: "0771234567" }).success
    ).toBe(false);
  });

  it("requires newPassword for password_reset in verifyOtpRequestSchema", () => {
    expect(
      verifyOtpRequestSchema.safeParse({
        indexNo: "22cis0275",
        purpose: "password_reset",
        code: "123456",
      }).success
    ).toBe(false);

    expect(
      verifyOtpRequestSchema.safeParse({
        indexNo: "22cis0275",
        purpose: "password_reset",
        code: "123456",
        newPassword: "NewPassword1",
      }).success
    ).toBe(true);

    expect(
      verifyOtpRequestSchema.safeParse({
        indexNo: "22cis0275",
        purpose: "email_verification",
        code: "123456",
      }).success
    ).toBe(true);
  });

  it("normalizes sendOtpRequestSchema indexNo", () => {
    const parsed = sendOtpRequestSchema.parse({
      indexNo: " 22cis0275 ",
      purpose: "email_verification",
    });
    expect(parsed.indexNo).toBe("22CIS0275");
  });

  it("rejects disallowed keys on studentProfilePatchSchema", () => {
    expect(studentProfilePatchSchema.safeParse({ phone: "771234567" }).success).toBe(true);
    expect(studentProfilePatchSchema.safeParse({ status: "suspended" }).success).toBe(false);
    expect(studentProfilePatchSchema.safeParse({ emailVerified: true }).success).toBe(false);
    expect(
      studentProfilePatchSchema.safeParse({ universityEmail: "other@sab.ac.lk" }).success
    ).toBe(false);
  });

  it("formats synthetic email and masks real email cleanly", () => {
    expect(toSyntheticEmail("22CIS0275", "students.portal.internal")).toBe(
      "22cis0275@students.portal.internal"
    );
    expect(maskEmail("22cis0275@ms.sab.ac.lk")).toBe("22***75@ms.sab.ac.lk");
    expect(maskEmail("ab@sab.ac.lk")).toBe("a***@sab.ac.lk");
  });
});
