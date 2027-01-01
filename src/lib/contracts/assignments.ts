import { z } from "zod";
import { indexNoSchema } from "./auth";
import { sportSlugSchema, toIsoString } from "./sports";

export const ASSIGNMENT_STATUSES = ["active", "revoked"] as const;

export const assignAdminRequestSchema = z.object({
  indexNo: indexNoSchema,
  sportId: sportSlugSchema,
});

export const revokeAdminRequestSchema = z.object({
  indexNo: indexNoSchema,
  sportId: sportSlugSchema,
});

export const activityLogInputSchema = z.object({
  action: z.string().trim().min(2, "Action is required").max(100),
  sportId: sportSlugSchema.nullable().default(null),
  targetId: z.string().trim().max(200).nullable().default(null),
  previousValue: z.record(z.string(), z.unknown()).nullable().optional(),
  newValue: z.record(z.string(), z.unknown()).nullable().optional(),
});

export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];
export type AssignAdminRequest = z.infer<typeof assignAdminRequestSchema>;
export type RevokeAdminRequest = z.infer<typeof revokeAdminRequestSchema>;
export type ActivityLogInput = z.infer<typeof activityLogInputSchema>;

export interface AdminAssignmentRecord {
  id: string;
  indexNo: string;
  studentUid: string;
  adminName: string;
  sportId: string;
  sportName: string;
  assignedBy: string;
  status: AssignmentStatus;
  assignedAt: string | null;
  revokedAt: string | null;
}

export interface StudentSearchHit {
  indexNo: string;
  uid: string;
  fullName: string;
  faculty: string | null;
  universityEmail: string;
  status: string;
}

export interface ActivityLogRecord {
  id: string;
  actorUid: string;
  actorName: string;
  action: string;
  sportId: string | null;
  targetId: string | null;
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  ipAddress: string | null;
  timestamp: string | null;
}

export function toAdminAssignmentRecord(
  id: string,
  data: Record<string, unknown>
): AdminAssignmentRecord {
  return {
    id,
    indexNo: String(data.indexNo ?? ""),
    studentUid: String(data.studentUid ?? ""),
    adminName: String(data.adminName ?? ""),
    sportId: String(data.sportId ?? ""),
    sportName: String(data.sportName ?? ""),
    assignedBy: String(data.assignedBy ?? ""),
    status: data.status === "revoked" ? "revoked" : "active",
    assignedAt: toIsoString(data.assignedAt),
    revokedAt: toIsoString(data.revokedAt),
  };
}

export function toActivityLogRecord(
  id: string,
  data: Record<string, unknown>
): ActivityLogRecord {
  const previousValue =
    data.previousValue && typeof data.previousValue === "object"
      ? (data.previousValue as Record<string, unknown>)
      : null;
  const newValue =
    data.newValue && typeof data.newValue === "object"
      ? (data.newValue as Record<string, unknown>)
      : null;

  return {
    id,
    actorUid: String(data.actorUid ?? ""),
    actorName: String(data.actorName ?? ""),
    action: String(data.action ?? ""),
    sportId: typeof data.sportId === "string" ? data.sportId : null,
    targetId: typeof data.targetId === "string" ? data.targetId : null,
    previousValue,
    newValue,
    ipAddress: typeof data.ipAddress === "string" ? data.ipAddress : null,
    timestamp: toIsoString(data.timestamp),
  };
}
