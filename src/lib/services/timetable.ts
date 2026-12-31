import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/lib/firebase/client";
import {
  practiceSessionInputSchema,
  practiceSessionUpdateSchema,
  timeToMinutes,
  toPracticeSessionRecord,
  type PracticeSessionInput,
  type PracticeSessionRecord,
  type PracticeSessionUpdate,
} from "@/lib/contracts/events";
import { sportSlugSchema, WEEKDAY_ORDER } from "@/lib/contracts/sports";

const WEEKDAY_INDEX = new Map<string, number>(WEEKDAY_ORDER.map((d, i) => [d, i]));

export async function listPracticeSessions(sportId: string): Promise<PracticeSessionRecord[]> {
  const slug = sportSlugSchema.parse(sportId);
  const snap = await getDocs(collection(db, `sports/${slug}/practiceSessions`));

  const sessions = snap.docs.map((d) =>
    toPracticeSessionRecord(d.id, (d.data() ?? {}) as Record<string, unknown>)
  );

  sessions.sort((a, b) => {
    const dayDiff = (WEEKDAY_INDEX.get(a.day) ?? 99) - (WEEKDAY_INDEX.get(b.day) ?? 99);
    if (dayDiff !== 0) return dayDiff;
    return a.startMinutes - b.startMinutes;
  });

  return sessions;
}

export async function createPracticeSession(
  sportId: string,
  input: PracticeSessionInput
): Promise<PracticeSessionRecord> {
  const slug = sportSlugSchema.parse(sportId);
  const parsed = practiceSessionInputSchema.parse(input);
  const startMinutes = timeToMinutes(parsed.startTime);

  const ref = await addDoc(collection(db, `sports/${slug}/practiceSessions`), {
    ...parsed,
    startMinutes,
  });

  const snap = await getDoc(ref);
  return toPracticeSessionRecord(ref.id, (snap.data() ?? {}) as Record<string, unknown>);
}

export async function updatePracticeSession(
  sportId: string,
  sessionId: string,
  patch: PracticeSessionUpdate
): Promise<PracticeSessionRecord> {
  const slug = sportSlugSchema.parse(sportId);
  const parsed = practiceSessionUpdateSchema.parse(patch);
  const ref = doc(db, `sports/${slug}/practiceSessions`, sessionId);

  const payload: Record<string, unknown> = { ...parsed };

  if (parsed.startTime !== undefined || parsed.endTime !== undefined) {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      throw new Error("Practice session not found.");
    }
    const nextStart = parsed.startTime ?? String(existing.data()?.startTime ?? "00:00");
    const nextEnd = parsed.endTime ?? String(existing.data()?.endTime ?? "00:00");
    if (timeToMinutes(nextEnd) <= timeToMinutes(nextStart)) {
      throw new Error("End time must be after start time.");
    }
    if (parsed.startTime) {
      payload.startMinutes = timeToMinutes(parsed.startTime);
    }
  }

  await updateDoc(ref, payload);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error("Practice session not found.");
  }
  return toPracticeSessionRecord(snap.id, (snap.data() ?? {}) as Record<string, unknown>);
}

export async function deletePracticeSession(sportId: string, sessionId: string): Promise<void> {
  const slug = sportSlugSchema.parse(sportId);
  await deleteDoc(doc(db, `sports/${slug}/practiceSessions`, sessionId));
}
