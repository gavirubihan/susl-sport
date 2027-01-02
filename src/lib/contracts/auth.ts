import { z } from "zod";

export const OTP_PURPOSES = ["email_verification", "password_reset"] as const;
export const GENDERS = ["Male", "Female"] as const;
export const STUDENT_STATUSES = ["pending_verification", "active", "suspended"] as const;
export const SUSL_FACULTIES = [
  "Faculty of Agricultural Sciences",
  "Faculty of Applied Sciences",
  "Faculty of Computing",
  "Faculty of Geomatics",
  "Faculty of Management Studies",
  "Faculty of Medicine",
  "Faculty of Social Sciences and Languages",
  "Faculty of Technology",
] as const;

export const facultySchema = z.enum(SUSL_FACULTIES);

export const INDEX_NO_REGEX = /^[A-Z0-9][A-Z0-9.-]{0,28}[A-Z0-9]$/;
export const UNIVERSITY_EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@([A-Za-z0-9-]+\.)?sab\.ac\.lk$/i;
export const PHONE_9_DIGIT_REGEX = /^\d{9}$/;
export const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeIndexNo(raw: string): string {
  return raw.trim().replace(/\s+/g, "").replace(/\//g, "-").toUpperCase();
}

export function normalizePhone(raw: string): string {
  return raw.replace(/[\s-]/g, "");
}

export function toSyntheticEmail(indexNo: string, domain?: string): string {
  const emailDomain =
    domain || process.env.NEXT_PUBLIC_AUTH_EMAIL_DOMAIN || "students.portal.internal";
  return `${normalizeIndexNo(indexNo).toLowerCase()}@${emailDomain}`;
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  if (local.length <= 2) return `${local[0] ?? "*"}***@${domain}`;
  if (local.length <= 4) return `${local[0]}***${local[local.length - 1]}@${domain}`;
  return `${local.slice(0, 2)}***${local.slice(-2)}@${domain}`;
}

export const indexNoSchema = z
  .string()
  .trim()
  .transform(normalizeIndexNo)
  .refine((v) => v.length >= 2, "Index number is required")
  .refine(
    (v) => INDEX_NO_REGEX.test(v) && !v.includes(".."),
    "Index number may only contain letters, numbers, hyphens, slashes, or dots"
  );

export const universityEmailSchema = z
  .string()
  .trim()
  .transform((v) => v.toLowerCase())
  .refine((v) => UNIVERSITY_EMAIL_REGEX.test(v), "Must be a valid sab.ac.lk university email");

export const phoneSchema = z
  .string()
  .trim()
  .transform(normalizePhone)
  .refine((v) => PHONE_9_DIGIT_REGEX.test(v), "Phone must be 9 digits");

function isValidIsoDateNotFuture(value: string): boolean {
  if (!ISO_DATE_REGEX.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return false;
  }
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return parsed.getTime() <= todayUtc;
}

export const dobSchema = z
  .string()
  .trim()
  .refine(isValidIsoDateNotFuture, "Date of birth must be a valid past or current YYYY-MM-DD date");

export const passwordSchema = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .max(128, "Password must be at most 128 characters")
  .refine((val) => {
    let classes = 0;
    if (/[A-Z]/.test(val)) classes += 1;
    if (/[a-z]/.test(val)) classes += 1;
    if (/\d/.test(val)) classes += 1;
    if (/[^A-Za-z0-9]/.test(val)) classes += 1;
    return classes >= 3;
  }, "Password must include at least 3 of: uppercase, lowercase, digit, symbol");

export const emergencyContactSchema = z.object({
  name: z.string().trim().max(100).nullable(),
  relationship: z.string().trim().max(60).nullable(),
  phone: z.string().trim().max(20).nullable(),
});

const optionalEmailSchema = z
  .union([z.string().trim().toLowerCase().email("Invalid email address"), z.literal(""), z.null()])
  .optional()
  .transform((v) => (!v ? null : v));

export const registerRequestSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(3, "Full name must be at least 3 characters")
      .max(100, "Full name must be at most 100 characters"),
    indexNo: indexNoSchema,
    dob: dobSchema,
    faculty: facultySchema,
    gender: z.enum(GENDERS),
    universityEmail: universityEmailSchema,
    otherEmail: optionalEmailSchema,
    phone: phoneSchema,
    password: passwordSchema,
  })
  .superRefine((data, ctx) => {
    if (data.universityEmail.endsWith("@ms.sab.ac.lk")) {
      const localPart = data.universityEmail.split("@")[0];
      if (
        localPart.replace(/[^a-z0-9]/g, "") !==
        data.indexNo.toLowerCase().replace(/[^a-z0-9]/g, "")
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["universityEmail"],
          message: "For @ms.sab.ac.lk addresses, the part before @ must match your index number",
        });
      }
    }
  });

export const sendOtpRequestSchema = z.object({
  indexNo: indexNoSchema,
  purpose: z.enum(OTP_PURPOSES),
});

export const verifyOtpRequestSchema = z
  .object({
    indexNo: indexNoSchema,
    purpose: z.enum(OTP_PURPOSES),
    code: z.string().trim().regex(/^\d{6}$/, "Code must be 6 digits"),
    newPassword: passwordSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.purpose === "password_reset" && !data.newPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["newPassword"],
        message: "New password is required for password reset",
      });
    }
  });

/**
 * Matches the Firestore Security Rule allowlist for student self-edits (§7).
 * `.strict()` rejects forbidden fields such as `status`, `emailVerified`, `uid`, `universityEmail`.
 */
export const studentProfilePatchSchema = z
  .object({
    fullName: z.string().trim().min(3).max(100),
    otherEmail: optionalEmailSchema,
    phone: phoneSchema,
    dob: dobSchema,
    gender: z.enum(GENDERS),
    faculty: z.string().trim().max(120).nullable(),
    department: z.string().trim().max(120).nullable(),
    academicYear: z.string().trim().max(40).nullable(),
    enrollmentYear: z.number().int().min(1990).max(2100).nullable(),
    photoURL: z.string().trim().url().max(500).nullable(),
    emergencyContact: emergencyContactSchema.nullable(),
  })
  .partial()
  .strict();

export type OtpPurpose = (typeof OTP_PURPOSES)[number];
export type Gender = (typeof GENDERS)[number];
export type Faculty = (typeof SUSL_FACULTIES)[number];
export type StudentStatus = (typeof STUDENT_STATUSES)[number];
export type EmergencyContact = z.infer<typeof emergencyContactSchema>;
export type RegisterRequest = z.infer<typeof registerRequestSchema>;
export type SendOtpRequest = z.infer<typeof sendOtpRequestSchema>;
export type VerifyOtpRequest = z.infer<typeof verifyOtpRequestSchema>;
export type StudentProfilePatch = z.infer<typeof studentProfilePatchSchema>;

export interface StudentProfile {
  indexNo: string;
  uid: string;
  fullName: string;
  dob: string | null;
  gender: Gender;
  universityEmail: string;
  otherEmail: string | null;
  phone: string;
  faculty: string | null;
  department: string | null;
  academicYear: string | null;
  enrollmentYear: number | null;
  emergencyContact: EmergencyContact | null;
  photoURL: string | null;
  emailVerified: boolean;
  status: StudentStatus;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface SessionUser {
  uid: string;
  role: "student" | "superAdmin";
  indexNo?: string;
  sportIds: string[];
  displayName: string | null;
}
