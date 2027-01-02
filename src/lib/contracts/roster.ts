import { z } from "zod";
import { GENDERS, INDEX_NO_REGEX, normalizeIndexNo, type Gender } from "./auth";
import { sportSlugSchema, toIsoString } from "./sports";

export const TEAM_ROLES = ["Captain", "Vice Captain", "Member", "Development"] as const;
export const TEAM_MEMBER_STATUSES = ["active", "inactive"] as const;
export const ROSTER_GENDERS = ["Male", "Female", "Mixed"] as const;
export const ROSTER_STATUSES = ["active", "inactive"] as const;
export const ROSTER_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SEASON_YEAR_REGEX = /^\d{4}[\/\-]\d{4}$/;

export type RosterGender = (typeof ROSTER_GENDERS)[number];
export type RosterStatus = (typeof ROSTER_STATUSES)[number];

export const rosterSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Roster ID is required")
  .max(40, "Roster ID is too long")
  .regex(ROSTER_SLUG_REGEX, "Roster ID must contain lowercase letters, digits, and hyphens only");

export function slugifyRosterName(name: string): string {
  const slug = name
    .trim()
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return slug || "squad";
}

export const DEFAULT_ROSTERS = [
  {
    id: "male",
    name: "Men's Team",
    gender: "Male",
    description: null,
    displayOrder: 1,
    status: "active",
  },
  {
    id: "female",
    name: "Women's Team",
    gender: "Female",
    description: null,
    displayOrder: 2,
    status: "active",
  },
] as const satisfies ReadonlyArray<{
  id: string;
  name: string;
  gender: RosterGender;
  description: string | null;
  displayOrder: number;
  status: RosterStatus;
}>;

export function toYearSlug(year: string): string {
  return year.trim().replace(/[\/\s]/g, "-");
}

export function toHistoryDocId(
  sportId: string,
  year: string,
  rosterId?: string | null
): string {
  const yearSlug = toYearSlug(year);
  const trimmedRoster = typeof rosterId === "string" ? rosterId.trim().toLowerCase() : "";
  return trimmedRoster ? `${sportId}_${yearSlug}_${trimmedRoster}` : `${sportId}_${yearSlug}`;
}

const optionalTrimmedString = (max: number) =>
  z
    .union([z.string().trim().max(max), z.null()])
    .optional()
    .transform((v) => (v === undefined || v === "" ? null : v));

const optionalEmail = z
  .union([z.string().trim().toLowerCase().email("Invalid email address"), z.literal(""), z.null()])
  .optional()
  .transform((v) => (v === undefined || v === "" ? null : v));

export const rosterInputSchema = z.object({
  id: rosterSlugSchema,
  name: z.string().trim().min(2, "Roster name is required").max(80),
  gender: z.enum(ROSTER_GENDERS),
  description: optionalTrimmedString(300),
  displayOrder: z.number().int().min(0).max(999).default(10),
  status: z.enum(ROSTER_STATUSES).default("active"),
});

export const rosterUpdateSchema = z
  .object({
    name: z.string().trim().min(2, "Roster name is required").max(80),
    gender: z.enum(ROSTER_GENDERS),
    description: z.union([z.string().trim().max(300), z.null()]),
    displayOrder: z.number().int().min(0).max(999),
    status: z.enum(ROSTER_STATUSES),
  })
  .partial()
  .strict();

export const rosterMemberInputSchema = z.object({
  rosterId: rosterSlugSchema,
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  position: z
    .union([z.string().trim().max(80), z.null()])
    .optional()
    .transform((v) => v ?? ""),
  jerseyNumber: optionalTrimmedString(10),
  faculty: optionalTrimmedString(120),
  batch: optionalTrimmedString(40),
  role: z.enum(TEAM_ROLES).default("Member"),
  status: z.enum(TEAM_MEMBER_STATUSES).default("active"),
  gender: z.enum(GENDERS),
  joinDate: z.string().trim().optional(),
  bio: optionalTrimmedString(600),
  appearances: z
    .union([z.number().int().min(0).max(500), z.null()])
    .optional()
    .transform((v) => (v === undefined ? null : v)),
  preferredFoot: optionalTrimmedString(40),
  publicContactEmail: optionalEmail,
  linkedIndexNo: z
    .string()
    .trim()
    .transform(normalizeIndexNo)
    .refine(
      (v) => INDEX_NO_REGEX.test(v) && !v.includes(".."),
      "Select a student registered for this sport"
    ),
  contactNumber: optionalTrimmedString(30),
});

export const rosterMemberUpdateSchema = z
  .object({
    rosterId: rosterSlugSchema,
    fullName: z.string().trim().min(2).max(100),
    position: z.union([z.string().trim().max(80), z.null()]).transform((v) => v ?? ""),
    jerseyNumber: z.union([z.string().trim().max(10), z.null()]),
    faculty: z.union([z.string().trim().max(120), z.null()]),
    batch: z.union([z.string().trim().max(40), z.null()]),
    role: z.enum(TEAM_ROLES),
    status: z.enum(TEAM_MEMBER_STATUSES),
    gender: z.enum(GENDERS),
    bio: z.union([z.string().trim().max(600), z.null()]),
    appearances: z.union([z.number().int().min(0).max(500), z.null()]),
    preferredFoot: z.union([z.string().trim().max(40), z.null()]),
    publicContactEmail: z.union([
      z.string().trim().toLowerCase().email(),
      z.literal(""),
      z.null(),
    ]),
    linkedIndexNo: z.union([
      z
        .string()
        .trim()
        .transform(normalizeIndexNo)
        .refine((v) => INDEX_NO_REGEX.test(v) && !v.includes("..")),
      z.literal(""),
      z.null(),
    ]),
    contactNumber: z.union([z.string().trim().max(30), z.null()]),
  })
  .partial()
  .strict();

export const seasonYearSchema = z
  .string()
  .trim()
  .regex(SEASON_YEAR_REGEX, "Year must use format YYYY/YYYY or YYYY-YYYY (e.g. 2024/2025)");

export const saveSeasonSnapshotSchema = z.object({
  sportId: sportSlugSchema,
  year: seasonYearSchema,
  rosterId: rosterSlugSchema,
});

export const listTeamHistoryQuerySchema = z.object({
  sportId: sportSlugSchema,
  year: seasonYearSchema.optional(),
  rosterId: rosterSlugSchema.optional(),
});

export type TeamRole = (typeof TEAM_ROLES)[number];
export type TeamMemberStatus = (typeof TEAM_MEMBER_STATUSES)[number];
export type RosterInput = z.infer<typeof rosterInputSchema>;
export type RosterUpdate = z.infer<typeof rosterUpdateSchema>;
export type RosterMemberInput = z.infer<typeof rosterMemberInputSchema>;
export type RosterMemberUpdate = z.infer<typeof rosterMemberUpdateSchema>;

export interface RosterRecord {
  id: string;
  name: string;
  gender: RosterGender;
  description: string | null;
  displayOrder: number;
  status: RosterStatus;
  createdBy: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface PublicRosterRecord {
  id: string;
  name: string;
  gender: RosterGender;
  description: string | null;
  displayOrder: number;
}

export interface RosterMemberRecord {
  id: string;
  rosterId: string | null;
  fullName: string;
  position: string;
  jerseyNumber: string | null;
  faculty: string | null;
  batch: string | null;
  role: TeamRole;
  status: TeamMemberStatus;
  gender: Gender | null;
  joinDate: string | null;
  bio: string | null;
  appearances: number | null;
  preferredFoot: string | null;
  publicContactEmail: string | null;
  linkedIndexNo: string | null;
  addedBy: string;
  contactNumber: string | null;
}

export interface HistoryMemberSnapshot {
  id: string | number;
  name: string;
  studentId: string | null;
  position: string;
  category: string | null;
  jerseyNumber: string | null;
  gender: Gender | null;
  faculty: string | null;
  batch: string | null;
  contactNumber: string | null;
}

export interface SeasonHistoryRecord {
  id: string;
  sportId: string;
  sport: string;
  year: string;
  yearSlug: string;
  rosterId: string | null;
  rosterName: string | null;
  gender: RosterGender | null;
  createdAt: string | null;
  savedBy: string | null;
  memberCount: number;
  members: HistoryMemberSnapshot[];
}

export interface PublicHistoricalTeamMember {
  name: string;
  position: string;
  category: string | null;
  jerseyNumber: string | null;
  gender: Gender | null;
}

export interface PublicHistoricalTeamRecord {
  id: string;
  sport: string;
  year: string;
  rosterId: string | null;
  rosterName: string | null;
  gender: RosterGender | null;
  memberCount: number;
  members: PublicHistoricalTeamMember[];
}

function toRosterGender(value: unknown): RosterGender | null {
  return typeof value === "string" && (ROSTER_GENDERS as readonly string[]).includes(value)
    ? (value as RosterGender)
    : null;
}

export function toRosterRecord(id: string, data: Record<string, unknown>): RosterRecord {
  const gender: RosterGender = toRosterGender(data.gender) ?? "Mixed";
  const status: RosterStatus = data.status === "inactive" ? "inactive" : "active";
  return {
    id: String(data.id ?? id),
    name: String(data.name ?? ""),
    gender,
    description: typeof data.description === "string" && data.description.trim() ? data.description : null,
    displayOrder: typeof data.displayOrder === "number" ? data.displayOrder : 10,
    status,
    createdBy: String(data.createdBy ?? ""),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}

/**
 * Strict allowlist for public roster metadata.
 * Strips `createdBy`, `createdAt`, `updatedAt`, and `status`.
 */
export function toPublicRosterRecord(
  id: string,
  data: Record<string, unknown>
): PublicRosterRecord {
  return {
    id: String(data.id ?? id),
    name: String(data.name ?? ""),
    gender: toRosterGender(data.gender) ?? "Mixed",
    description: typeof data.description === "string" && data.description.trim() ? data.description : null,
    displayOrder: typeof data.displayOrder === "number" ? data.displayOrder : 10,
  };
}

export function toRosterMemberRecord(
  id: string,
  teamData: Record<string, unknown>,
  privateData?: Record<string, unknown>
): RosterMemberRecord {
  const role: TeamRole = (TEAM_ROLES as readonly string[]).includes(String(teamData.role))
    ? (String(teamData.role) as TeamRole)
    : "Member";
  const status: TeamMemberStatus = teamData.status === "inactive" ? "inactive" : "active";
  const gender: Gender | null =
    typeof teamData.gender === "string" && (GENDERS as readonly string[]).includes(teamData.gender)
      ? (teamData.gender as Gender)
      : null;
  const rosterId =
    typeof teamData.rosterId === "string" && teamData.rosterId.trim()
      ? teamData.rosterId.trim()
      : null;

  return {
    id,
    rosterId,
    fullName: String(teamData.fullName ?? ""),
    position: String(teamData.position ?? ""),
    jerseyNumber: typeof teamData.jerseyNumber === "string" ? teamData.jerseyNumber : null,
    faculty: typeof teamData.faculty === "string" ? teamData.faculty : null,
    batch: typeof teamData.batch === "string" ? teamData.batch : null,
    role,
    status,
    gender,
    joinDate: toIsoString(teamData.joinDate),
    bio: typeof teamData.bio === "string" ? teamData.bio : null,
    appearances: typeof teamData.appearances === "number" ? teamData.appearances : null,
    preferredFoot: typeof teamData.preferredFoot === "string" ? teamData.preferredFoot : null,
    publicContactEmail:
      typeof teamData.publicContactEmail === "string" ? teamData.publicContactEmail : null,
    linkedIndexNo: typeof teamData.linkedIndexNo === "string" ? teamData.linkedIndexNo : null,
    addedBy: String(teamData.addedBy ?? ""),
    contactNumber:
      typeof privateData?.contactNumber === "string" ? privateData.contactNumber : null,
  };
}

/**
 * Strict allowlist sanitizer for `GET /api/team-history`.
 * Strips `studentId`, `faculty`, `batch`, `contactNumber`, `savedBy`, and internal IDs (§6.2 & §14.2).
 */
export function toPublicHistoricalTeamRecord(
  id: string,
  data: Record<string, unknown>
): PublicHistoricalTeamRecord {
  const rawMembers = Array.isArray(data.members) ? data.members : [];
  const members: PublicHistoricalTeamMember[] = rawMembers.map((raw) => {
    const m = (raw ?? {}) as Record<string, unknown>;
    const gender: Gender | null =
      typeof m.gender === "string" && (GENDERS as readonly string[]).includes(m.gender)
        ? (m.gender as Gender)
        : null;
    return {
      name: String(m.name ?? ""),
      position: String(m.position ?? ""),
      category: typeof m.category === "string" ? m.category : null,
      jerseyNumber: typeof m.jerseyNumber === "string" ? m.jerseyNumber : null,
      gender,
    };
  });

  return {
    id: String(data.id ?? id),
    sport: String(data.sport ?? ""),
    year: String(data.year ?? ""),
    rosterId:
      typeof data.rosterId === "string" && data.rosterId.trim() ? data.rosterId.trim() : null,
    rosterName:
      typeof data.rosterName === "string" && data.rosterName.trim()
        ? data.rosterName.trim()
        : null,
    gender: toRosterGender(data.gender),
    memberCount: typeof data.memberCount === "number" ? data.memberCount : members.length,
    members,
  };
}

export function toSeasonHistoryRecord(
  id: string,
  data: Record<string, unknown>
): SeasonHistoryRecord {
  const rawMembers = Array.isArray(data.members) ? data.members : [];
  const members: HistoryMemberSnapshot[] = rawMembers.map((raw, idx) => {
    const m = (raw ?? {}) as Record<string, unknown>;
    const gender: Gender | null =
      typeof m.gender === "string" && (GENDERS as readonly string[]).includes(m.gender)
        ? (m.gender as Gender)
        : null;
    return {
      id: typeof m.id === "string" || typeof m.id === "number" ? m.id : idx + 1,
      name: String(m.name ?? ""),
      studentId: typeof m.studentId === "string" ? m.studentId : null,
      position: String(m.position ?? ""),
      category: typeof m.category === "string" ? m.category : null,
      jerseyNumber: typeof m.jerseyNumber === "string" ? m.jerseyNumber : null,
      gender,
      faculty: typeof m.faculty === "string" ? m.faculty : null,
      batch: typeof m.batch === "string" ? m.batch : null,
      contactNumber: typeof m.contactNumber === "string" ? m.contactNumber : null,
    };
  });

  const year = String(data.year ?? "");
  return {
    id: String(data.id ?? id),
    sportId: String(data.sportId ?? ""),
    sport: String(data.sport ?? ""),
    year,
    yearSlug: String(data.yearSlug ?? toYearSlug(year)),
    rosterId:
      typeof data.rosterId === "string" && data.rosterId.trim() ? data.rosterId.trim() : null,
    rosterName:
      typeof data.rosterName === "string" && data.rosterName.trim()
        ? data.rosterName.trim()
        : null,
    gender: toRosterGender(data.gender),
    createdAt: toIsoString(data.createdAt),
    savedBy: typeof data.savedBy === "string" ? data.savedBy : null,
    memberCount: typeof data.memberCount === "number" ? data.memberCount : members.length,
    members,
  };
}
