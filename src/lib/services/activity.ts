import {
  addDoc,
  collection,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase/client";
import {
  activityLogInputSchema,
  toActivityLogRecord,
  type ActivityLogRecord,
} from "@/lib/contracts/assignments";

/**
 * Logs an informational admin action from the browser.
 * Authoritative entries (assign, revoke, delete-sport) are written server-side instead.
 */
export async function logActivity(
  action: string,
  sportId: string | null,
  targetId: string | null,
  previousValue?: Record<string, unknown> | null,
  newValue?: Record<string, unknown> | null
): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sign in required.");
  }

  const parsed = activityLogInputSchema.parse({
    action,
    sportId,
    targetId,
    previousValue,
    newValue,
  });

  const ref = await addDoc(collection(db, "activityLog"), {
    actorUid: user.uid,
    actorName: user.displayName || user.email || user.uid,
    action: parsed.action,
    sportId: parsed.sportId,
    targetId: parsed.targetId,
    previousValue: parsed.previousValue ?? null,
    newValue: parsed.newValue ?? null,
    ipAddress: null,
    timestamp: serverTimestamp(),
  });

  return ref.id;
}

/**
 * Super Admin recent activity feed (newest first).
 */
export async function listRecentActivity(maxItems = 25): Promise<ActivityLogRecord[]> {
  const safeLimit = Math.min(100, Math.max(1, Math.floor(maxItems)));
  const snap = await getDocs(
    query(collection(db, "activityLog"), orderBy("timestamp", "desc"), limit(safeLimit))
  );

  return snap.docs.map((d) =>
    toActivityLogRecord(d.id, (d.data() ?? {}) as Record<string, unknown>)
  );
}
