import { z } from "zod";
import { GENDERS, type Gender } from "./auth";
import type { PublicRosterRecord } from "./roster";

export const PARTICIPATION_TYPES = ["Team Sports", "Individual"] as const;
export const VENUE_TYPES = ["Indoor", "Outdoor"] as const;
export const SPORT_STATUSES = ["active", "inactive"] as const;
export const SPORT_SORT_OPTIONS = ["name", "popularity"] as const;
export const WEEKDAY_ORDER = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const SPORT_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const sportSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(60, "Slug must be at most 60 characters")
  .regex(SPORT_SLUG_REGEX, "Slug must contain lowercase letters, digits, and hyphens only");

const optionalUrlSchema = z
  .union([z.string().trim().url("Invalid URL").max(1000), z.literal("")])
  .transform((v) => v);

export const createSportSchema = z.object({
  name: z.string().trim().min(2, "Sport name is too short").max(80, "Sport name is too long"),
  slug: sportSlugSchema,
  participationType: z.enum(PARTICIPATION_TYPES),
  venueType: z.enum(VENUE_TYPES),
  description: z.string().trim().min(10, "Description must be at least 10 characters").max(1500),
  status: z.enum(SPORT_STATUSES).default("active"),
  coverImageUrl: optionalUrlSchema.default(""),
  coverImagePublicId: z.string().trim().max(300).default(""),
  logoUrl: optionalUrlSchema.default(""),
  logoPublicId: z.string().trim().max(300).default(""),
  coachName: z.string().trim().max(100).default(""),
  contactEmail: z
    .union([z.string().trim().toLowerCase().email("Invalid contact email"), z.literal("")])
    .default(""),
  contactPhone: z.string().trim().max(30).default(""),
});

/**
 * Super Admin updates: everything except immutable `slug`, `createdBy`, `createdAt`.
 */
export const superAdminSportUpdateSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    participationType: z.enum(PARTICIPATION_TYPES),
    venueType: z.enum(VENUE_TYPES),
    description: z.string().trim().min(10).max(1500),
    status: z.enum(SPORT_STATUSES),
    coverImageUrl: optionalUrlSchema,
    coverImagePublicId: z.string().trim().max(300),
    logoUrl: optionalUrlSchema,
    logoPublicId: z.string().trim().max(300),
    coachName: z.string().trim().max(100),
    contactEmail: z.union([z.string().trim().toLowerCase().email(), z.literal("")]),
    contactPhone: z.string().trim().max(30),
  })
  .partial()
  .strict();

/**
 * Sport Admin updates (§7 & §14 decision 3): cannot change name, category, or status.
 */
export const sportAdminDetailsUpdateSchema = z
  .object({
    description: z.string().trim().min(10).max(1500),
    coachName: z.string().trim().max(100),
    contactEmail: z.union([z.string().trim().toLowerCase().email(), z.literal("")]),
    contactPhone: z.string().trim().max(30),
    coverImageUrl: optionalUrlSchema,
    coverImagePublicId: z.string().trim().max(300),
    logoUrl: optionalUrlSchema,
    logoPublicId: z.string().trim().max(300),
  })
  .partial()
  .strict();

export const setSportStatusSchema = z.object({
  status: z.enum(SPORT_STATUSES),
});

export const deleteSportRequestSchema = z.object({
  confirmName: z.string().trim().min(1, "Confirmation name is required"),
});

export const listSportsQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  participationType: z.enum(PARTICIPATION_TYPES).optional(),
  venueType: z.enum(VENUE_TYPES).optional(),
  sort: z.enum(SPORT_SORT_OPTIONS).default("name"),
});

export type ParticipationType = (typeof PARTICIPATION_TYPES)[number];
export type VenueType = (typeof VENUE_TYPES)[number];
export type SportStatus = (typeof SPORT_STATUSES)[number];
export type SportSortOption = (typeof SPORT_SORT_OPTIONS)[number];
export type Weekday = (typeof WEEKDAY_ORDER)[number];
export type CreateSportInput = z.infer<typeof createSportSchema>;
export type SuperAdminSportUpdate = z.infer<typeof superAdminSportUpdateSchema>;
export type SportAdminDetailsUpdate = z.infer<typeof sportAdminDetailsUpdateSchema>;
export type ListSportsQuery = z.infer<typeof listSportsQuerySchema>;

export interface PublicSportListItem {
  slug: string;
  name: string;
  description: string;
  participationType: ParticipationType;
  venueType: VenueType;
  coverImageUrl: string;
  logoUrl: string;
  memberCount: number;
}

export interface PublicSportDetail {
  slug: string;
  name: string;
  description: string;
  participationType: ParticipationType;
  venueType: VenueType;
  coverImageUrl: string;
  logoUrl: string;
  coachName: string;
  contactEmail: string;
  contactPhone: string;
}

export interface PublicTeamMember {
  id: string;
  rosterId: string | null;
  fullName: string;
  position: string;
  jerseyNumber: string | null;
  role: string;
  gender: Gender | null;
  bio: string | null;
  appearances: number | null;
  preferredFoot: string | null;
  joinDate: string | null;
  publicContactEmail?: string;
}

export interface PublicPracticeSession {
  id: string;
  rosterId: string | null;
  day: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  sessionType: string;
  location: string;
  notes: string | null;
}

export interface PublicSportEvent {
  id: string;
  sportId: string;
  sportName: string;
  title: string;
  type: string;
  date: string | null;
  time: string;
  location: string;
  description: string;
  status: string;
  isPosted: boolean;
  postImage: string | null;
}

export interface PublicSportBundle {
  sport: PublicSportDetail;
  rosters: PublicRosterRecord[];
  team: PublicTeamMember[];
  practiceSessions: PublicPracticeSession[];
  events: {
    upcoming: PublicSportEvent[];
    past: PublicSportEvent[];
  };
}

export interface ManagedSport {
  slug: string;
  name: string;
  description: string;
  participationType: ParticipationType;
  venueType: VenueType;
  status: SportStatus;
  coverImageUrl: string;
  coverImagePublicId: string;
  logoUrl: string;
  logoPublicId: string;
  coachName: string;
  contactEmail: string;
  contactPhone: string;
  createdBy: string;
  createdAt: string | null;
  updatedAt: string | null;
}

export function toIsoString(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object" && "toDate" in value && typeof value.toDate === "function") {
    const dt = value.toDate() as Date;
    return Number.isNaN(dt.getTime()) ? null : dt.toISOString();
  }
  return null;
}

export function toPublicSportListItem(
  slug: string,
  data: Record<string, unknown>,
  memberCount: number
): PublicSportListItem {
  return {
    slug: String(data.slug ?? slug),
    name: String(data.name ?? ""),
    description: String(data.description ?? ""),
    participationType: (data.participationType === "Individual"
      ? "Individual"
      : "Team Sports") as ParticipationType,
    venueType: (data.venueType === "Indoor" ? "Indoor" : "Outdoor") as VenueType,
    coverImageUrl: String(data.coverImageUrl ?? ""),
    logoUrl: String(data.logoUrl ?? ""),
    memberCount,
  };
}

export function toPublicSportDetail(
  slug: string,
  data: Record<string, unknown>
): PublicSportDetail {
  return {
    slug: String(data.slug ?? slug),
    name: String(data.name ?? ""),
    description: String(data.description ?? ""),
    participationType: (data.participationType === "Individual"
      ? "Individual"
      : "Team Sports") as ParticipationType,
    venueType: (data.venueType === "Indoor" ? "Indoor" : "Outdoor") as VenueType,
    coverImageUrl: String(data.coverImageUrl ?? ""),
    logoUrl: String(data.logoUrl ?? ""),
    coachName: String(data.coachName ?? ""),
    contactEmail: String(data.contactEmail ?? ""),
    contactPhone: String(data.contactPhone ?? ""),
  };
}

/**
 * Strict allowlist for public roster items.
 * Never exposes `linkedIndexNo`, `addedBy`, `faculty`, `batch`, or `teamPrivate` fields.
 * `publicContactEmail` is included only for the Captain.
 */
export function toPublicTeamMember(
  id: string,
  data: Record<string, unknown>
): PublicTeamMember {
  const role = String(data.role ?? "Member");
  const gender: Gender | null =
    typeof data.gender === "string" && (GENDERS as readonly string[]).includes(data.gender)
      ? (data.gender as Gender)
      : null;
  const rosterId =
    typeof data.rosterId === "string" && data.rosterId.trim() ? data.rosterId.trim() : null;
  const base: PublicTeamMember = {
    id,
    rosterId,
    fullName: String(data.fullName ?? ""),
    position: String(data.position ?? ""),
    jerseyNumber: typeof data.jerseyNumber === "string" ? data.jerseyNumber : null,
    role,
    gender,
    bio: typeof data.bio === "string" ? data.bio : null,
    appearances: typeof data.appearances === "number" ? data.appearances : null,
    preferredFoot: typeof data.preferredFoot === "string" ? data.preferredFoot : null,
    joinDate: toIsoString(data.joinDate),
  };

  if (
    role === "Captain" &&
    typeof data.publicContactEmail === "string" &&
    data.publicContactEmail.trim()
  ) {
    base.publicContactEmail = data.publicContactEmail.trim();
  }

  return base;
}

export function toPublicPracticeSession(
  id: string,
  data: Record<string, unknown>
): PublicPracticeSession {
  return {
    id,
    rosterId:
      typeof data.rosterId === "string" && data.rosterId.trim() ? data.rosterId.trim() : null,
    day: String(data.day ?? ""),
    startTime: String(data.startTime ?? ""),
    endTime: String(data.endTime ?? ""),
    startMinutes: typeof data.startMinutes === "number" ? data.startMinutes : 0,
    sessionType: String(data.sessionType ?? "Training"),
    location: String(data.location ?? ""),
    notes: typeof data.notes === "string" ? data.notes : null,
  };
}

export function toPublicSportEvent(
  id: string,
  sportId: string,
  sportName: string,
  data: Record<string, unknown>
): PublicSportEvent {
  return {
    id,
    sportId: String(data.sportId ?? sportId),
    sportName: String(data.sportName ?? sportName),
    title: String(data.title ?? ""),
    type: String(data.type ?? "Announcement"),
    date: toIsoString(data.date),
    time: String(data.time ?? ""),
    location: String(data.location ?? ""),
    description: String(data.description ?? ""),
    status: String(data.status ?? "Scheduled"),
    isPosted: Boolean(data.isPosted),
    postImage: typeof data.postImage === "string" ? data.postImage : null,
  };
}

export function toManagedSport(slug: string, data: Record<string, unknown>): ManagedSport {
  return {
    slug: String(data.slug ?? slug),
    name: String(data.name ?? ""),
    description: String(data.description ?? ""),
    participationType: (data.participationType === "Individual"
      ? "Individual"
      : "Team Sports") as ParticipationType,
    venueType: (data.venueType === "Indoor" ? "Indoor" : "Outdoor") as VenueType,
    status: (data.status === "inactive" ? "inactive" : "active") as SportStatus,
    coverImageUrl: String(data.coverImageUrl ?? ""),
    coverImagePublicId: String(data.coverImagePublicId ?? ""),
    logoUrl: String(data.logoUrl ?? ""),
    logoPublicId: String(data.logoPublicId ?? ""),
    coachName: String(data.coachName ?? ""),
    contactEmail: String(data.contactEmail ?? ""),
    contactPhone: String(data.contactPhone ?? ""),
    createdBy: String(data.createdBy ?? ""),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
  };
}
