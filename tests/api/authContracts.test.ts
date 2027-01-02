import { describe, expect, it } from "vitest";
import {
  SUSL_FACULTIES,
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
    faculty: "Faculty of Computing",
    gender: "Male",
    universityEmail: "22CIS0275@MS.SAB.AC.LK",
    otherEmail: "",
    phone: "77 123-4567",
    password: "Password1",
  };

  it("normalizes indexNo, emails, phone, and accepts matching @ms.sab.ac.lk email", () => {
    const parsed = registerRequestSchema.parse(validRegister);
    expect(parsed.indexNo).toBe("22CIS0275");
    expect(parsed.faculty).toBe("Faculty of Computing");
    expect(parsed.universityEmail).toBe("22cis0275@ms.sab.ac.lk");
    expect(parsed.otherEmail).toBeNull();
    expect(parsed.phone).toBe("771234567");
  });

  it("allows only Male and Female genders in registration and profile updates", () => {
    expect(registerRequestSchema.safeParse({ ...validRegister, gender: "Male" }).success).toBe(
      true
    );
    expect(
      registerRequestSchema.safeParse({ ...validRegister, gender: "Female" }).success
    ).toBe(true);
    expect(
      registerRequestSchema.safeParse({ ...validRegister, gender: "Other" }).success
    ).toBe(false);
    expect(registerRequestSchema.safeParse({ ...validRegister, gender: "" }).success).toBe(false);
    expect(studentProfilePatchSchema.safeParse({ gender: "Male" }).success).toBe(true);
    expect(studentProfilePatchSchema.safeParse({ gender: "Female" }).success).toBe(true);
    expect(studentProfilePatchSchema.safeParse({ gender: "Other" }).success).toBe(false);
  });

  it("requires a valid SUSL faculty on registration", () => {
    const { faculty: _omitted, ...withoutFaculty } = validRegister;
    expect(registerRequestSchema.safeParse(withoutFaculty).success).toBe(false);
    expect(
      registerRequestSchema.safeParse({ ...validRegister, faculty: "" }).success
    ).toBe(false);
    expect(
      registerRequestSchema.safeParse({ ...validRegister, faculty: "Unknown Faculty" }).success
    ).toBe(false);
    for (const faculty of SUSL_FACULTIES) {
      expect(registerRequestSchema.safeParse({ ...validRegister, faculty }).success).toBe(true);
    }
  });

  it("rejects mismatched @ms.sab.ac.lk local-part (anti-squatting rule)", () => {
    const res = registerRequestSchema.safeParse({
      ...validRegister,
      universityEmail: "22cis9999@ms.sab.ac.lk",
    });
    expect(res.success).toBe(false);
  });

  it("accepts non-ms sab.ac.lk subdomains and diverse faculty index formats", () => {
    const res = registerRequestSchema.safeParse({
      ...validRegister,
      universityEmail: "kasun.p@geo.sab.ac.lk",
    });
    expect(res.success).toBe(true);

    // Different SUSL faculty formats normalize safely for Firestore IDs & synthetic Auth emails
    expect(
      registerRequestSchema.parse({
        ...validRegister,
        indexNo: "20/AG/1045",
        universityEmail: "20ag1045@ms.sab.ac.lk",
      }).indexNo
    ).toBe("20-AG-1045");
    expect(
      registerRequestSchema.parse({
        ...validRegister,
        indexNo: "MED/22/014",
        universityEmail: "med22014@med.sab.ac.lk",
      }).indexNo
    ).toBe("MED-22-014");
    for (const fmt of ["EP22045", "22-GEO-045", "22.MGT.045", "19APSE4123"]) {
      expect(
        registerRequestSchema.safeParse({
          ...validRegister,
          indexNo: fmt,
          universityEmail: "student@geo.sab.ac.lk",
        }).success
      ).toBe(true);
    }

    // Unsafe or empty values are still rejected
    for (const bad of ["", "A", "22_CIS_001", "admin@sab.ac.lk", "22..001"]) {
      expect(
        registerRequestSchema.safeParse({
          ...validRegister,
          indexNo: bad,
          universityEmail: "student@geo.sab.ac.lk",
        }).success
      ).toBe(false);
    }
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
