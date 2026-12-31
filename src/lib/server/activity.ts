import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "./firebaseAdmin";

export interface ServerActivityEntry {
  actorUid: string;
  actorName: string;
  action: string;
  sportId: string | null;
  targetId: string | null;
  previousValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  ipAddress?: string | null;
}

/**
 * Cross-member export (§9): writes an authoritative audit entry to `activityLog`
 * using the Admin SDK with server timestamp and optional request IP.
 */
export async function logActivityServer(entry: ServerActivityEntry): Promise<string> {
  const ref = await adminDb.collection("activityLog").add({
    actorUid: entry.actorUid,
    actorName: entry.actorName,
    action: entry.action,
    sportId: entry.sportId,
    targetId: entry.targetId,
    previousValue: entry.previousValue ?? null,
    newValue: entry.newValue ?? null,
    ipAddress: entry.ipAddress ?? null,
    timestamp: FieldValue.serverTimestamp(),
  });
  return ref.id;
}
