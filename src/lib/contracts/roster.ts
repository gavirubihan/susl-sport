import { z } from "zod";
import { GENDERS, type Gender } from "./auth";
import { sportSlugSchema, toIsoString } from "./sports";

export const TEAM_ROLES = ["Captain", "Vice Captain", "Member", "Development"] as const;
export const TEAM_MEMBER_STATUSES = ["active", "inactive"] as const;
export const SEASON_YEAR_REGEX = /^\d{4}[\/\-]\d{4}$/;

export function toYearSlug(year: string): string {
  return year.trim().replace(/[\/\s]/g, "-");
}

export function toHistoryDocId(sportId: string, year: string): string {
  return `${sportId}_${toYearSlug(year)}`;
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

export const rosterMemberInputSchema = z.object({
  fullName: z.string().trim().min(2, "Full name is required").max(100),
  position: z.string().trim().min(1, "Position is required").max(80),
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
    .transform((v) => v.toUpperCase())
    .refine(
      (v) => /^\d{2}[A-Z]{2,4}\d{4}$/.test(v),
      "Select a student registered for this sport"
    ),
  contactNumber: optionalTrimmedString(30),
});

export const rosterMemberUpdateSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    position: z.string().trim().min(1).max(80),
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
      z.string().trim().toUpperCase().regex(/^\d{2}[A-Z]{2,4}\d{4}$/),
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
});

export const listTeamHistoryQuerySchema = z.object({
  sportId: sportSlugSchema,
  year: seasonYearSchema.optional(),
});

export type TeamRole = (typeof TEAM_ROLES)[number];
export type TeamMemberStatus = (typeof TEAM_MEMBER_STATUSES)[number];
export type RosterMemberInput = z.infer<typeof rosterMemberInputSchema>;
export type RosterMemberUpdate = z.infer<typeof rosterMemberUpdateSchema>;

export interface RosterMemberRecord {
  id: string;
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
  memberCount: number;
  members: PublicHistoricalTeamMember[];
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

  return {
    id,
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
    createdAt: toIsoString(data.createdAt),
    savedBy: typeof data.savedBy === "string" ? data.savedBy : null,
    memberCount: typeof data.memberCount === "number" ? data.memberCount : members.length,
    members,
  };
}
