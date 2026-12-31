import "server-only";
import { Timestamp, type Query } from "firebase-admin/firestore";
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
  const fetchLimit = query.sportId ? query.limit : Math.min(query.limit * 3, 150);

  let baseQuery: Query = adminDb.collectionGroup("events");
  if (query.sportId) {
    baseQuery = baseQuery.where("sportId", "==", query.sportId);
  }

  const snap =
    query.scope === "upcoming"
      ? await baseQuery
          .where("status", "==", "Scheduled")
          .where("date", ">=", now)
          .orderBy("date", "asc")
          .limit(fetchLimit)
          .get()
      : await baseQuery
          .where("status", "==", "Completed")
          .orderBy("date", "desc")
          .limit(fetchLimit)
          .get();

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
