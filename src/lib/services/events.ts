import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase/client";
import {
  eventInputSchema,
  eventUpdateSchema,
  toSportEventRecord,
  type EventInput,
  type EventUpdate,
  type SportEventRecord,
} from "@/lib/contracts/events";
import { sportSlugSchema } from "@/lib/contracts/sports";

function requireSignedInUser() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sign in required.");
  }
  return user;
}

export async function listSportEvents(sportId: string): Promise<SportEventRecord[]> {
  const slug = sportSlugSchema.parse(sportId);
  const snap = await getDocs(collection(db, `sports/${slug}/events`));

  const events = snap.docs.map((d) =>
    toSportEventRecord(d.id, (d.data() ?? {}) as Record<string, unknown>)
  );

  events.sort((a, b) => {
    const msA = a.date ? Date.parse(a.date) : 0;
    const msB = b.date ? Date.parse(b.date) : 0;
    return msB - msA;
  });

  return events;
}

export async function createSportEvent(
  sportId: string,
  input: EventInput
): Promise<SportEventRecord> {
  const user = requireSignedInUser();
  const slug = sportSlugSchema.parse(sportId);
  const parsed = eventInputSchema.parse(input);

  const sportSnap = await getDoc(doc(db, "sports", slug));
  if (!sportSnap.exists()) {
    throw new Error("Sport not found.");
  }
  const sportName = String(sportSnap.data()?.name ?? slug);

  const ref = await addDoc(collection(db, `sports/${slug}/events`), {
    title: parsed.title,
    type: parsed.type,
    date: Timestamp.fromDate(new Date(parsed.date)),
    time: parsed.time,
    location: parsed.location,
    description: parsed.description,
    status: parsed.status,
    sportId: slug,
    sportName,
    isPosted: parsed.isPosted,
    postImage: parsed.postImage ?? null,
    postedAt: parsed.isPosted ? serverTimestamp() : null,
    createdBy: user.uid,
  });

  const snap = await getDoc(ref);
  return toSportEventRecord(ref.id, (snap.data() ?? {}) as Record<string, unknown>);
}

export async function updateSportEvent(
  sportId: string,
  eventId: string,
  patch: EventUpdate
): Promise<SportEventRecord> {
  requireSignedInUser();
  const slug = sportSlugSchema.parse(sportId);
  const parsed = eventUpdateSchema.parse(patch);
  const ref = doc(db, `sports/${slug}/events`, eventId);

  const payload: Record<string, unknown> = { ...parsed };
  if (parsed.date !== undefined) {
    payload.date = Timestamp.fromDate(new Date(parsed.date));
  }
  if (parsed.isPosted === true) {
    payload.postedAt = serverTimestamp();
  } else if (parsed.isPosted === false) {
    payload.postedAt = null;
  }

  await updateDoc(ref, payload);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error("Event not found.");
  }
  return toSportEventRecord(snap.id, (snap.data() ?? {}) as Record<string, unknown>);
}

export async function deleteSportEvent(sportId: string, eventId: string): Promise<void> {
  requireSignedInUser();
  const slug = sportSlugSchema.parse(sportId);
  await deleteDoc(doc(db, `sports/${slug}/events`, eventId));
}
