import { z } from "zod";
import { GENDERS, indexNoSchema, type Gender } from "./auth";
import { sportSlugSchema, toIsoString } from "./sports";

export const REGISTRATION_STATUSES = ["active", "waitlisted", "cancelled"] as const;

export const registerSportRequestSchema = z.object({
  sportId: sportSlugSchema,
});

export const cancelRegistrationRequestSchema = z.object({
  sportId: sportSlugSchema,
  action: z.literal("cancel"),
});

export const updateRegistrationStatusSchema = z.object({
  status: z.enum(REGISTRATION_STATUSES),
});

export const syncRegistrationGenderSchema = z.object({
  sportId: sportSlugSchema,
  indexNo: indexNoSchema,
});

export const listRegistrationsFilterSchema = z.object({
  sportId: sportSlugSchema.optional(),
  status: z.enum(REGISTRATION_STATUSES).optional(),
  search: z.string().trim().max(100).optional(),
  cursor: z.string().trim().min(1).optional(),
  pageSize: z.number().int().min(1).max(100).default(25),
});

export type RegistrationStatus = (typeof REGISTRATION_STATUSES)[number];
export type RegisterSportRequest = z.infer<typeof registerSportRequestSchema>;
export type CancelRegistrationRequest = z.infer<typeof cancelRegistrationRequestSchema>;
export type UpdateRegistrationStatus = z.infer<typeof updateRegistrationStatusSchema>;
export type ListRegistrationsFilter = z.infer<typeof listRegistrationsFilterSchema>;

export interface StudentRegistrationItem {
  regId: string;
  sportId: string;
  sportName: string;
  status: RegistrationStatus;
  registeredAt: string | null;
  cancelledAt: string | null;
}

export interface RegistrationRecord {
  regId: string;
  indexNo: string;
  sportId: string;
  studentUid: string;
  status: RegistrationStatus;
  fullName: string;
  faculty: string | null;
  gender: Gender | null;
  universityEmail: string;
  phone: string;
  registeredAt: string | null;
  cancelledAt: string | null;
}

export interface PaginatedRegistrations {
  items: RegistrationRecord[];
  nextCursor: string | null;
}

export function toRegistrationRecord(
  regId: string,
  data: Record<string, unknown>
): RegistrationRecord {
  const status: RegistrationStatus =
    data.status === "waitlisted" || data.status === "cancelled" ? data.status : "active";
  const gender: Gender | null =
    typeof data.gender === "string" && (GENDERS as readonly string[]).includes(data.gender)
      ? (data.gender as Gender)
      : null;

  return {
    regId,
    indexNo: String(data.indexNo ?? ""),
    sportId: String(data.sportId ?? ""),
    studentUid: String(data.studentUid ?? ""),
    status,
    fullName: String(data.fullName ?? ""),
    faculty:
      typeof data.faculty === "string" && data.faculty.trim() ? data.faculty.trim() : null,
    gender,
    universityEmail: String(data.universityEmail ?? ""),
    phone: String(data.phone ?? ""),
    registeredAt: toIsoString(data.registeredAt),
    cancelledAt: toIsoString(data.cancelledAt),
  };
}

/**
 * RFC-4180 CSV escaping with spreadsheet formula-injection protection.
 */
function escapeCsvCell(raw: string): string {
  const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(guarded)) {
    return `"${guarded.replace(/"/g, '""')}"`;
  }
  return guarded;
}

export function formatRegistrationsCsv(rows: RegistrationRecord[]): string {
  const header = [
    "Index No",
    "Full Name",
    "Gender",
    "Faculty",
    "University Email",
    "Phone",
    "Sport ID",
    "Status",
    "Registered At",
    "Cancelled At",
  ];
  const lines = [header.join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.indexNo,
        row.fullName,
        row.gender ?? "",
        row.faculty ?? "",
        row.universityEmail,
        row.phone,
        row.sportId,
        row.status,
        row.registeredAt ?? "",
        row.cancelledAt ?? "",
      ]
        .map((cell) => escapeCsvCell(String(cell)))
        .join(",")
    );
  }
  return `${lines.join("\r\n")}\r\n`;
}
