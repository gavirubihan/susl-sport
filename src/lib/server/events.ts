import "server-only";
import { Timestamp } from "firebase-admin/firestore";
import { adminDb } from "./firebaseAdmin";
import { listActiveSportIds } from "./sports";
import {
  toPublicEventFeedItem,
  type ListEventsQuery,
  type PublicEventFeedItem,
} from "@/lib/contracts/events";

/**
 * Public events feed backed by the `events` Collection Group Query (`GET /api/events`, §6.2).
 * Filters strictly to active sports and allowlisted public fields.
 */
export async function listPublicEvents(query: ListEventsQuery): Promise<PublicEventFeedItem[]> {
  const activeSportIds = new Set(await listActiveSportIds());
  if (activeSportIds.size === 0) {
    return [];
  }
  if (query.sportId && !activeSportIds.has(query.sportId)) {
    return [];
  }

  const now = Timestamp.now();
  const baseQuery =
    query.scope === "upcoming"
      ? adminDb
          .collectionGroup("events")
          .where("status", "==", "Scheduled")
          .where("date", ">=", now)
          .orderBy("date", "asc")
      : adminDb
          .collectionGroup("events")
          .where("status", "==", "Completed")
          .orderBy("date", "desc");

  const snap = await baseQuery.get();

  const items: PublicEventFeedItem[] = [];
  for (const doc of snap.docs) {
    const data = (doc.data() ?? {}) as Record<string, unknown>;
    const sportId = String(data.sportId ?? "");
    if (!activeSportIds.has(sportId)) continue;
    if (query.sportId && sportId !== query.sportId) continue;

    items.push(toPublicEventFeedItem(doc.id, data));
    if (items.length >= query.limit) break;
  }

  return items;
}
