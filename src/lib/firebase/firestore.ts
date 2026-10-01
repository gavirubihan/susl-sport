import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  query,
  where,
  type DocumentData,
} from "firebase/firestore";
import { db } from "./client";
import { sportsCatalog, sports } from "@/data/sports";
import { events } from "@/data/events";
import type { SportCatalogItem, SportItem } from "@/types/sport";

/**
 * Fetch all sports catalog items
 * Reads from Firestore collection 'sports' if available, otherwise falls back to static catalog.
 */
export async function getSportsList(): Promise<SportCatalogItem[]> {
  try {
    const sportsCol = collection(db, "sports");
    const snapshot = await getDocs(sportsCol);
    if (!snapshot.empty) {
      return snapshot.docs.map((d) => ({ id: d.id, ...d.data() } as unknown as SportCatalogItem));
    }
  } catch (error) {
    // Graceful fallback to static data
    console.warn("Firestore sports read fallback to local data:", error);
  }
  return sportsCatalog;
}

/**
 * Fetch a single sport by its slug or name
 */
export async function getSportBySlug(slug: string): Promise<SportCatalogItem | undefined> {
  const normalized = slug.toLowerCase().replace(/-/g, " ");
  try {
    const sportsCol = collection(db, "sports");
    const q = query(sportsCol, where("slug", "==", slug));
    const snapshot = await getDocs(q);
    if (!snapshot.empty) {
      return snapshot.docs[0].data() as SportCatalogItem;
    }
  } catch (error) {
    console.warn("Firestore sport slug read fallback to local data:", error);
  }
  return sportsCatalog.find(
    (s) => s.name.toLowerCase() === normalized || s.name.toLowerCase().replace(/\s+/g, "-") === slug
  );
}

/**
 * Fetch upcoming university sports events
 */
export async function getUpcomingEvents() {
  try {
    const eventsCol = collection(db, "events");
    const snapshot = await getDocs(eventsCol);
    if (!snapshot.empty) {
      return snapshot.docs.map((d) => d.data());
    }
  } catch (error) {
    console.warn("Firestore events read fallback to local data:", error);
  }
  return events;
}

/**
 * Save or update registration in Firestore
 */
export async function saveRegistration(record: DocumentData) {
  try {
    const regDoc = doc(collection(db, "registrations"));
    await setDoc(regDoc, { ...record, createdAt: new Date().toISOString() });
    return { success: true, id: regDoc.id };
  } catch (error) {
    console.error("Failed to save registration to Firestore:", error);
    return { success: false, error };
  }
}
