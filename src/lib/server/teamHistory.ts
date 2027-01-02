import "server-only";
import { adminDb } from "./firebaseAdmin";
import { getActiveSport } from "./sports";
import {
  toPublicHistoricalTeamRecord,
  toYearSlug,
  type PublicHistoricalTeamRecord,
} from "@/lib/contracts/roster";

/**
 * Lists public historical team snapshots for an active sport (`GET /api/team-history`).
 * Strictly strips `studentId`, `faculty`, `batch`, `contactNumber`, and internal metadata.
 */
export async function listPublicTeamHistory(
  sportId: string,
  year?: string,
  rosterId?: string
): Promise<PublicHistoricalTeamRecord[]> {
  await getActiveSport(sportId); // throws 404 NOT_FOUND for missing or inactive sports

  const snap = await adminDb
    .collection("team_history")
    .where("sportId", "==", sportId)
    .get();

  const targetYearSlug = year ? toYearSlug(year) : null;
  const targetRosterId = rosterId ? rosterId.trim().toLowerCase() : null;

  const records = snap.docs
    .map((doc) => ({ id: doc.id, data: (doc.data() ?? {}) as Record<string, unknown> }))
    .filter(({ data }) => {
      if (targetYearSlug) {
        const docSlug = toYearSlug(String(data.yearSlug ?? data.year ?? ""));
        if (docSlug !== targetYearSlug) return false;
      }
      if (targetRosterId) {
        const docRosterId = typeof data.rosterId === "string" ? data.rosterId.trim().toLowerCase() : "";
        if (docRosterId !== targetRosterId) return false;
      }
      return true;
    })
    .map(({ id, data }) => toPublicHistoricalTeamRecord(id, data));

  records.sort((a, b) => {
    const yearDiff = b.year.localeCompare(a.year, undefined, { numeric: true });
    if (yearDiff !== 0) return yearDiff;
    if (a.rosterName && !b.rosterName) return -1;
    if (!a.rosterName && b.rosterName) return 1;
    return (a.rosterName ?? "").localeCompare(b.rosterName ?? "");
  });
  return records;
}

/**
 * Cross-member export (§9): deletes `team_history` documents for a sport in batches
 * up to `deadlineMs`, supporting resumable delete cascades.
 */
export async function deleteHistoryBySportBounded(
  sportId: string,
  deadlineMs: number,
  batchSize = 400
): Promise<{ deleted: number; complete: boolean }> {
  let deleted = 0;
  while (Date.now() < deadlineMs) {
    const snap = await adminDb
      .collection("team_history")
      .where("sportId", "==", sportId)
      .limit(batchSize)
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

    if (snap.docs.length < batchSize) {
      return { deleted, complete: true };
    }
  }
  return { deleted, complete: false };
}

/**
 * Cross-member export (§9): deletes all `team_history` documents for a sport in batches.
 */
export async function deleteHistoryBySport(sportId: string, batchSize = 400): Promise<number> {
  const result = await deleteHistoryBySportBounded(sportId, Number.POSITIVE_INFINITY, batchSize);
  return result.deleted;
}
