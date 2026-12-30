import "server-only";
import { createHash } from "node:crypto";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./firebaseAdmin";
import { syncSportIds } from "./claims";
import type { Caller } from "./auth";
import { Errors } from "@/lib/api/errors";
import {
  toPublicPracticeSession,
  toPublicSportDetail,
  toPublicSportEvent,
  toPublicSportListItem,
  toPublicTeamMember,
  WEEKDAY_ORDER,
  type ListSportsQuery,
  type PublicPracticeSession,
  type PublicSportBundle,
  type PublicSportEvent,
  type PublicSportListItem,
} from "@/lib/contracts/sports";

export interface SportDocRecord {
  id: string;
  data: Record<string, unknown>;
}

const WEEKDAY_INDEX = new Map<string, number>(WEEKDAY_ORDER.map((day, idx) => [day, idx]));
const DELETE_SUBCOLLECTIONS = ["team", "teamPrivate", "practiceSessions", "events"] as const;
const DELETE_BATCH_SIZE = 400;

/**
 * Cross-member interface (§9): fetches a sport by slug and throws 404 if missing or inactive.
 */
export async function getActiveSport(sportId: string): Promise<SportDocRecord> {
  const snap = await adminDb.doc(`sports/${sportId}`).get();
  if (!snap.exists || snap.get("status") !== "active") {
    throw Errors.notFound("Sport");
  }
  return { id: snap.id, data: (snap.data() ?? {}) as Record<string, unknown> };
}

/**
 * Cross-member interface (§9): lists all active sport IDs (slugs), sorted ascending.
 */
export async function listActiveSportIds(): Promise<string[]> {
  const snap = await adminDb.collection("sports").where("status", "==", "active").get();
  return snap.docs.map((d) => d.id).sort();
}

export interface ListPublicSportsDeps {
  countActiveBySport?: (sportIds: string[]) => Promise<Record<string, number>>;
}

async function defaultCountActiveBySport(sportIds: string[]): Promise<Record<string, number>> {
  const entries = await Promise.all(
    sportIds.map(async (sportId) => {
      const agg = await adminDb
        .collection("registrations")
        .where("sportId", "==", sportId)
        .where("status", "==", "active")
        .count()
        .get();
      const count = agg.data().count;
      return [sportId, typeof count === "number" ? count : 0] as const;
    })
  );
  return Object.fromEntries(entries);
}

/**
 * Public catalog list (`GET /api/sports`). Uses parallel Firestore `count()`
 * aggregation queries instead of stored counters (§6.2 & §14.3).
 */
export async function listPublicSports(
  query: ListSportsQuery,
  deps: ListPublicSportsDeps = {}
): Promise<PublicSportListItem[]> {
  const snap = await adminDb.collection("sports").where("status", "==", "active").get();
  const qLower = query.q?.toLowerCase() ?? "";

  const filtered = snap.docs
    .map((doc) => ({ id: doc.id, data: (doc.data() ?? {}) as Record<string, unknown> }))
    .filter(({ data }) => {
      if (query.participationType && data.participationType !== query.participationType) {
        return false;
      }
      if (query.venueType && data.venueType !== query.venueType) {
        return false;
      }
      if (qLower) {
        const name = String(data.name ?? "").toLowerCase();
        const desc = String(data.description ?? "").toLowerCase();
        if (!name.includes(qLower) && !desc.includes(qLower)) {
          return false;
        }
      }
      return true;
    });

  if (filtered.length === 0) {
    return [];
  }

  const counter = deps.countActiveBySport ?? defaultCountActiveBySport;
  const counts = await counter(filtered.map((item) => item.id));

  const items = filtered.map(({ id, data }) => toPublicSportListItem(id, data, counts[id] ?? 0));

  items.sort((a, b) => {
    if (query.sort === "popularity") {
      if (b.memberCount !== a.memberCount) return b.memberCount - a.memberCount;
    }
    return a.name.localeCompare(b.name);
  });

  return items;
}

function sortSessions(sessions: PublicPracticeSession[]): PublicPracticeSession[] {
  return [...sessions].sort((a, b) => {
    const dayDiff = (WEEKDAY_INDEX.get(a.day) ?? 99) - (WEEKDAY_INDEX.get(b.day) ?? 99);
    if (dayDiff !== 0) return dayDiff;
    return a.startMinutes - b.startMinutes;
  });
}

function eventMillis(ev: PublicSportEvent): number {
  if (!ev.date) return 0;
  const ms = Date.parse(ev.date);
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Public sport detail bundle (`GET /api/sports/[sportId]`).
 * Applies strict allowlists so no private student/admin/teamPrivate fields can leak.
 */
export async function getPublicSportBundle(sportId: string): Promise<PublicSportBundle> {
  const { id, data } = await getActiveSport(sportId);
  const sport = toPublicSportDetail(id, data);

  const [teamSnap, sessionsSnap, eventsSnap] = await Promise.all([
    adminDb.collection(`sports/${id}/team`).where("status", "==", "active").get(),
    adminDb.collection(`sports/${id}/practiceSessions`).get(),
    adminDb.collection(`sports/${id}/events`).get(),
  ]);

  const team = teamSnap.docs.map((doc) =>
    toPublicTeamMember(doc.id, (doc.data() ?? {}) as Record<string, unknown>)
  );

  const practiceSessions = sortSessions(
    sessionsSnap.docs.map((doc) =>
      toPublicPracticeSession(doc.id, (doc.data() ?? {}) as Record<string, unknown>)
    )
  );

  const nowMs = Date.now();
  const allEvents = eventsSnap.docs.map((doc) =>
    toPublicSportEvent(doc.id, id, sport.name, (doc.data() ?? {}) as Record<string, unknown>)
  );

  const upcoming = allEvents
    .filter((ev) => ev.status === "Scheduled" && eventMillis(ev) >= nowMs)
    .sort((a, b) => eventMillis(a) - eventMillis(b))
    .slice(0, 20);

  const past = allEvents
    .filter((ev) => ev.status === "Completed")
    .sort((a, b) => eventMillis(b) - eventMillis(a))
    .slice(0, 10);

  return {
    sport,
    team,
    practiceSessions,
    events: { upcoming, past },
  };
}

export const CASCADE_STEPS = [
  "archive",
  "assignments",
  "registrations",
  "history",
  "subcollections",
  "cloudinary",
  "finalize",
] as const;

export type CascadeStep = (typeof CASCADE_STEPS)[number];

export interface DeleteCascadeCounts {
  assignmentsRevoked: number;
  registrationsDeleted: number;
  historyDeleted: number;
  subcollectionDocsDeleted: number;
  cloudinaryDeleted: boolean;
}

export type DeleteCascadeResult =
  | { deleted: true; counts: DeleteCascadeCounts }
  | { deleted: false; remaining: CascadeStep[]; counts: DeleteCascadeCounts };

export interface DeleteCascadeOptions {
  budgetMs?: number;
  revokeAllForSport?: (sportId: string) => Promise<string[]>;
  syncSportIds?: (indexNo: string) => Promise<string[]>;
  deleteRegistrationsBySport?: (sportId: string) => Promise<number>;
  deleteHistoryBySport?: (sportId: string) => Promise<number>;
  deleteCloudinaryAsset?: (publicId: string) => Promise<boolean>;
  logActivityServer?: (entry: Record<string, unknown>) => Promise<void>;
}

async function defaultRevokeAllForSport(sportId: string): Promise<string[]> {
  const snap = await adminDb
    .collection("adminAssignments")
    .where("sportId", "==", sportId)
    .where("status", "==", "active")
    .get();
  if (snap.empty) return [];

  const affected = new Set<string>();
  const batch = adminDb.batch();
  for (const doc of snap.docs) {
    const indexNo = doc.get("indexNo");
    if (typeof indexNo === "string" && indexNo) {
      affected.add(indexNo);
    }
    batch.update(doc.ref, {
      status: "revoked",
      revokedAt: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();
  return [...affected];
}

async function deleteQueryInChunks(
  collectionName: string,
  sportId: string,
  deadline: number
): Promise<{ deleted: number; complete: boolean }> {
  let deleted = 0;
  while (Date.now() < deadline) {
    const snap = await adminDb
      .collection(collectionName)
      .where("sportId", "==", sportId)
      .limit(DELETE_BATCH_SIZE)
      .get();
    if (snap.empty) {
      return { deleted, complete: true };
    }
    const batch = adminDb.batch();
    for (const doc of snap.docs) {
      batch.delete(doc.ref);
    }
    await batch.commit();
    deleted += snap.docs.length;
    if (snap.docs.length < DELETE_BATCH_SIZE) {
      return { deleted, complete: true };
    }
  }
  return { deleted, complete: false };
}

async function deleteSportSubcollections(
  sportId: string,
  deadline: number
): Promise<{ deleted: number; complete: boolean }> {
  let deleted = 0;
  for (const sub of DELETE_SUBCOLLECTIONS) {
    if (Date.now() >= deadline) {
      return { deleted, complete: false };
    }
    const colRef = adminDb.collection(`sports/${sportId}/${sub}`);
    while (Date.now() < deadline) {
      const snap = await colRef.limit(DELETE_BATCH_SIZE).get();
      if (snap.empty) break;
      const batch = adminDb.batch();
      for (const doc of snap.docs) {
        batch.delete(doc.ref);
      }
      await batch.commit();
      deleted += snap.docs.length;
      if (snap.docs.length < DELETE_BATCH_SIZE) break;
    }
    const checkRemaining = await colRef.limit(1).get();
    if (!checkRemaining.empty) {
      return { deleted, complete: false };
    }
  }
  return { deleted, complete: true };
}

async function defaultDeleteCloudinaryAsset(publicId: string): Promise<boolean> {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!publicId || !cloudName || !apiKey || !apiSecret) {
    return false;
  }

  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHash("sha1")
    .update(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`)
    .digest("hex");

  const body = new URLSearchParams({
    public_id: publicId,
    api_key: apiKey,
    timestamp: String(timestamp),
    signature,
  });

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/destroy`,
    { method: "POST", body }
  );
  if (!res.ok) return false;
  const json = (await res.json().catch(() => null)) as { result?: string } | null;
  return json?.result === "ok" || json?.result === "not found";
}

async function defaultLogActivityServer(entry: Record<string, unknown>): Promise<void> {
  await adminDb.collection("activityLog").add({
    ...entry,
    timestamp: Timestamp.now(),
  });
}

/**
 * Resumable, time-budgeted sport delete cascade (`DELETE /api/sports/[sportId]`).
 * Each step is idempotent so the UI can retry whenever HTTP 202 is returned (§6.4).
 */
export async function deleteSportCascade(
  sportId: string,
  confirmName: string,
  actor: Caller,
  opts: DeleteCascadeOptions = {}
): Promise<DeleteCascadeResult> {
  const sportRef = adminDb.doc(`sports/${sportId}`);
  const sportSnap = await sportRef.get();
  if (!sportSnap.exists) {
    throw Errors.notFound("Sport");
  }

  const sportName = String(sportSnap.get("name") ?? "");
  if (confirmName !== sportName) {
    throw Errors.validation({
      confirmName: "Confirmation name does not match the sport name",
    });
  }

  const coverImagePublicId = String(sportSnap.get("coverImagePublicId") ?? "");
  const budgetMs = opts.budgetMs ?? 8000;
  const deadline = Date.now() + budgetMs;

  const counts: DeleteCascadeCounts = {
    assignmentsRevoked: 0,
    registrationsDeleted: 0,
    historyDeleted: 0,
    subcollectionDocsDeleted: 0,
    cloudinaryDeleted: false,
  };

  const remaining: CascadeStep[] = [...CASCADE_STEPS];
  const markDone = (step: CascadeStep) => {
    const idx = remaining.indexOf(step);
    if (idx !== -1) remaining.splice(idx, 1);
  };
  const outOfBudget = () => Date.now() >= deadline;

  // 1. Archive immediately so public routes stop serving it.
  if (sportSnap.get("status") !== "inactive") {
    await sportRef.update({
      status: "inactive",
      updatedAt: FieldValue.serverTimestamp(),
    });
  }
  markDone("archive");
  if (outOfBudget()) return { deleted: false, remaining, counts };

  // 2. Revoke active admin assignments and resync claims.
  const revokeFn = opts.revokeAllForSport ?? defaultRevokeAllForSport;
  const syncFn = opts.syncSportIds ?? syncSportIds;
  const affectedIndexNos = await revokeFn(sportId);
  counts.assignmentsRevoked = affectedIndexNos.length;
  for (const indexNo of affectedIndexNos) {
    await syncFn(indexNo);
  }
  markDone("assignments");
  if (outOfBudget()) return { deleted: false, remaining, counts };

  // 3. Delete registrations for this sport.
  if (opts.deleteRegistrationsBySport) {
    counts.registrationsDeleted = await opts.deleteRegistrationsBySport(sportId);
    markDone("registrations");
  } else {
    const regResult = await deleteQueryInChunks("registrations", sportId, deadline);
    counts.registrationsDeleted = regResult.deleted;
    if (!regResult.complete) return { deleted: false, remaining, counts };
    markDone("registrations");
  }
  if (outOfBudget()) return { deleted: false, remaining, counts };

  // 4. Delete season history records for this sport.
  if (opts.deleteHistoryBySport) {
    counts.historyDeleted = await opts.deleteHistoryBySport(sportId);
    markDone("history");
  } else {
    const histResult = await deleteQueryInChunks("team_history", sportId, deadline);
    counts.historyDeleted = histResult.deleted;
    if (!histResult.complete) return { deleted: false, remaining, counts };
    markDone("history");
  }
  if (outOfBudget()) return { deleted: false, remaining, counts };

  // 5. Delete sport subcollections (team, teamPrivate, practiceSessions, events).
  const subResult = await deleteSportSubcollections(sportId, deadline);
  counts.subcollectionDocsDeleted = subResult.deleted;
  if (!subResult.complete) return { deleted: false, remaining, counts };
  markDone("subcollections");
  if (outOfBudget()) return { deleted: false, remaining, counts };

  // 6. Delete Cloudinary cover asset if configured.
  if (coverImagePublicId) {
    const destroyFn = opts.deleteCloudinaryAsset ?? defaultDeleteCloudinaryAsset;
    counts.cloudinaryDeleted = await destroyFn(coverImagePublicId);
  }
  markDone("cloudinary");
  if (outOfBudget()) return { deleted: false, remaining, counts };

  // 7. Delete sport document itself and record authoritative activity log entry.
  await sportRef.delete();
  const logFn = opts.logActivityServer ?? defaultLogActivityServer;
  await logFn({
    actorUid: actor.uid,
    actorName: "Super Admin",
    action: "sport.delete",
    sportId,
    targetId: sportId,
    previousValue: { name: sportName },
    newValue: null,
    ipAddress: null,
  });
  markDone("finalize");

  return { deleted: true, counts };
}
