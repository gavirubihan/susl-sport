import { z } from "zod";
import { rosterSlugSchema } from "./roster";
import { sportSlugSchema, toIsoString, WEEKDAY_ORDER } from "./sports";

export const EVENT_TYPES = ["Match", "Announcement"] as const;
export const EVENT_STATUSES = ["Scheduled", "Cancelled", "Completed"] as const;
export const EVENT_SCOPES = ["upcoming", "past"] as const;
export const SESSION_TYPES = [
  "Training",
  "Match Prep",
  "Strength & Conditioning",
  "Recovery",
] as const;

export const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}

const optionalTrimmedText = (max: number) =>
  z
    .union([z.string().trim().max(max), z.null()])
    .optional()
    .transform((v) => (v === undefined || v === "" ? null : v));

const optionalImageUrl = z
  .union([z.string().trim().url("Invalid image URL").max(1000), z.literal(""), z.null()])
  .optional()
  .transform((v) => (!v ? null : v));

const optionalRosterId = z
  .union([rosterSlugSchema, z.literal(""), z.null()])
  .optional()
  .transform((v) => (!v ? null : v));

export const practiceSessionInputSchema = z
  .object({
    rosterId: optionalRosterId,
    day: z.enum(WEEKDAY_ORDER),
    startTime: z.string().trim().regex(TIME_24H_REGEX, "Start time must be HH:MM (24-hour)"),
    endTime: z.string().trim().regex(TIME_24H_REGEX, "End time must be HH:MM (24-hour)"),
    sessionType: z.enum(SESSION_TYPES).default("Training"),
    location: z.string().trim().min(2, "Location is required").max(150),
    notes: optionalTrimmedText(400),
  })
  .superRefine((data, ctx) => {
    if (timeToMinutes(data.endTime) <= timeToMinutes(data.startTime)) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "End time must be after start time",
      });
    }
  });

export const practiceSessionUpdateSchema = z
  .object({
    rosterId: optionalRosterId,
    day: z.enum(WEEKDAY_ORDER),
    startTime: z.string().trim().regex(TIME_24H_REGEX, "Start time must be HH:MM (24-hour)"),
    endTime: z.string().trim().regex(TIME_24H_REGEX, "End time must be HH:MM (24-hour)"),
    sessionType: z.enum(SESSION_TYPES),
    location: z.string().trim().min(2).max(150),
    notes: z.union([z.string().trim().max(400), z.null()]),
  })
  .partial()
  .strict()
  .superRefine((data, ctx) => {
    if (
      data.startTime &&
      data.endTime &&
      timeToMinutes(data.endTime) <= timeToMinutes(data.startTime)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["endTime"],
        message: "End time must be after start time",
      });
    }
  });

const eventDateSchema = z
  .string()
  .trim()
  .refine((v) => !Number.isNaN(Date.parse(v)), "Date must be a valid ISO date or timestamp");

export const eventInputSchema = z.object({
  title: z.string().trim().min(2, "Title is required").max(140),
  type: z.enum(EVENT_TYPES),
  date: eventDateSchema,
  time: z.string().trim().min(1, "Time is required").max(40),
  location: z.string().trim().min(2, "Location is required").max(150),
  description: z.string().trim().max(2000).default(""),
  status: z.enum(EVENT_STATUSES).default("Scheduled"),
  isPosted: z.boolean().default(false),
  postImage: optionalImageUrl,
});

export const eventUpdateSchema = z
  .object({
    title: z.string().trim().min(2).max(140),
    type: z.enum(EVENT_TYPES),
    date: eventDateSchema,
    time: z.string().trim().min(1).max(40),
    location: z.string().trim().min(2).max(150),
    description: z.string().trim().max(2000),
    status: z.enum(EVENT_STATUSES),
    isPosted: z.boolean(),
    postImage: optionalImageUrl,
  })
  .partial()
  .strict();

export const listEventsQuerySchema = z.object({
  scope: z.enum(EVENT_SCOPES).default("upcoming"),
  sportId: sportSlugSchema.optional(),
  limit: z.coerce.number().int().min(1).max(50).default(6),
});

export type EventType = (typeof EVENT_TYPES)[number];
export type EventStatus = (typeof EVENT_STATUSES)[number];
export type EventScope = (typeof EVENT_SCOPES)[number];
export type SessionType = (typeof SESSION_TYPES)[number];
export type PracticeSessionInput = z.infer<typeof practiceSessionInputSchema>;
export type PracticeSessionUpdate = z.infer<typeof practiceSessionUpdateSchema>;
export type EventInput = z.infer<typeof eventInputSchema>;
export type EventUpdate = z.infer<typeof eventUpdateSchema>;
export type ListEventsQuery = z.infer<typeof listEventsQuerySchema>;

export interface PracticeSessionRecord {
  id: string;
  rosterId: string | null;
  day: string;
  startTime: string;
  endTime: string;
  startMinutes: number;
  sessionType: SessionType;
  location: string;
  notes: string | null;
}

export interface SportEventRecord {
  id: string;
  sportId: string;
  sportName: string;
  title: string;
  type: EventType;
  date: string | null;
  time: string;
  location: string;
  description: string;
  status: EventStatus;
  isPosted: boolean;
  postImage: string | null;
  postedAt: string | null;
  createdBy: string;
}

export interface PublicEventFeedItem {
  id: string;
  sportId: string;
  sportName: string;
  title: string;
  type: EventType;
  date: string | null;
  time: string;
  location: string;
  description: string;
  status: EventStatus;
  isPosted: boolean;
  postImage: string | null;
}

export function toPracticeSessionRecord(
  id: string,
  data: Record<string, unknown>
): PracticeSessionRecord {
  const startTime = String(data.startTime ?? "00:00");
  const sessionType: SessionType = (SESSION_TYPES as readonly string[]).includes(
    String(data.sessionType)
  )
    ? (String(data.sessionType) as SessionType)
    : "Training";

  return {
    id,
    rosterId:
      typeof data.rosterId === "string" && data.rosterId.trim() ? data.rosterId.trim() : null,
    day: String(data.day ?? ""),
    startTime,
    endTime: String(data.endTime ?? "00:00"),
    startMinutes:
      typeof data.startMinutes === "number"
        ? data.startMinutes
        : TIME_24H_REGEX.test(startTime)
          ? timeToMinutes(startTime)
          : 0,
    sessionType,
    location: String(data.location ?? ""),
    notes: typeof data.notes === "string" ? data.notes : null,
  };
}

export function toSportEventRecord(
  id: string,
  data: Record<string, unknown>
): SportEventRecord {
  const type: EventType = data.type === "Match" ? "Match" : "Announcement";
  const status: EventStatus =
    data.status === "Cancelled" || data.status === "Completed" ? data.status : "Scheduled";

  return {
    id,
    sportId: String(data.sportId ?? ""),
    sportName: String(data.sportName ?? ""),
    title: String(data.title ?? ""),
    type,
    date: toIsoString(data.date),
    time: String(data.time ?? ""),
    location: String(data.location ?? ""),
    description: String(data.description ?? ""),
    status,
    isPosted: Boolean(data.isPosted),
    postImage: typeof data.postImage === "string" ? data.postImage : null,
    postedAt: toIsoString(data.postedAt),
    createdBy: String(data.createdBy ?? ""),
  };
}

/**
 * Strict public feed allowlist (`GET /api/events`, §6.2).
 * Never exposes `createdBy`, `postedAt`, or internal user fields.
 */
export function toPublicEventFeedItem(
  id: string,
  data: Record<string, unknown>
): PublicEventFeedItem {
  const type: EventType = data.type === "Match" ? "Match" : "Announcement";
  const status: EventStatus =
    data.status === "Cancelled" || data.status === "Completed" ? data.status : "Scheduled";

  return {
    id,
    sportId: String(data.sportId ?? ""),
    sportName: String(data.sportName ?? ""),
    title: String(data.title ?? ""),
    type,
    date: toIsoString(data.date),
    time: String(data.time ?? ""),
    location: String(data.location ?? ""),
    description: String(data.description ?? ""),
    status,
    isPosted: Boolean(data.isPosted),
    postImage: typeof data.postImage === "string" ? data.postImage : null,
  };
}
