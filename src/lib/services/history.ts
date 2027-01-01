import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase/client";
import { GENDERS, type Gender } from "@/lib/contracts/auth";
import {
  saveSeasonSnapshotSchema,
  toHistoryDocId,
  toSeasonHistoryRecord,
  toYearSlug,
  type HistoryMemberSnapshot,
  type SeasonHistoryRecord,
} from "@/lib/contracts/roster";
import { sportSlugSchema } from "@/lib/contracts/sports";

function requireSignedInUser() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sign in required.");
  }
  return user;
}

/**
 * Saves an immutable yearly roster snapshot to `team_history/{sportId}_{yearSlug}`.
 * Firestore rules reject overwriting an existing season snapshot.
 */
export async function saveSeasonSnapshot(
  sportId: string,
  year: string
): Promise<SeasonHistoryRecord> {
  const user = requireSignedInUser();
  const parsed = saveSeasonSnapshotSchema.parse({ sportId, year });
  const yearSlug = toYearSlug(parsed.year);
  const docId = toHistoryDocId(parsed.sportId, parsed.year);
  const historyRef = doc(db, "team_history", docId);

  const [existing, sportSnap, teamSnap, privateSnap] = await Promise.all([
    getDoc(historyRef),
    getDoc(doc(db, "sports", parsed.sportId)),
    getDocs(
      query(collection(db, `sports/${parsed.sportId}/team`), where("status", "==", "active"))
    ),
    getDocs(collection(db, `sports/${parsed.sportId}/teamPrivate`)),
  ]);

  if (existing.exists()) {
    throw new Error(
      `A historical snapshot for ${parsed.sportId} season ${parsed.year} already exists and cannot be overwritten.`
    );
  }
  if (!sportSnap.exists()) {
    throw new Error("Sport not found.");
  }
  if (teamSnap.empty) {
    throw new Error("Cannot save a season snapshot with an empty active roster.");
  }

  const privateMap = new Map<string, string | null>();
  for (const d of privateSnap.docs) {
    const val = d.data()?.contactNumber;
    privateMap.set(d.id, typeof val === "string" ? val : null);
  }

  const members: HistoryMemberSnapshot[] = teamSnap.docs.map((d, idx) => {
    const data = d.data() ?? {};
    const gender: Gender | null =
      typeof data.gender === "string" && (GENDERS as readonly string[]).includes(data.gender)
        ? (data.gender as Gender)
        : null;
    return {
      id: idx + 1,
      name: String(data.fullName ?? ""),
      studentId: typeof data.linkedIndexNo === "string" ? data.linkedIndexNo : null,
      position: String(data.position ?? ""),
      category: typeof data.role === "string" ? data.role : null,
      jerseyNumber: typeof data.jerseyNumber === "string" ? data.jerseyNumber : null,
      gender,
      faculty: typeof data.faculty === "string" ? data.faculty : null,
      batch: typeof data.batch === "string" ? data.batch : null,
      contactNumber: privateMap.get(d.id) ?? null,
    };
  });

  const sportName = String(sportSnap.data()?.name ?? parsed.sportId);

  await setDoc(historyRef, {
    id: docId,
    sportId: parsed.sportId,
    sport: sportName,
    year: parsed.year,
    yearSlug,
    createdAt: serverTimestamp(),
    savedBy: user.displayName || user.uid,
    memberCount: members.length,
    members,
  });

  const created = await getDoc(historyRef);
  return toSeasonHistoryRecord(docId, (created.data() ?? {}) as Record<string, unknown>);
}

/**
 * Lists full historical snapshots for admins of `sportId` (newest year first).
 */
export async function listHistory(sportId: string): Promise<SeasonHistoryRecord[]> {
  const slug = sportSlugSchema.parse(sportId);
  const snap = await getDocs(
    query(collection(db, "team_history"), where("sportId", "==", slug))
  );

  const records = snap.docs.map((d) =>
    toSeasonHistoryRecord(d.id, (d.data() ?? {}) as Record<string, unknown>)
  );

  records.sort((a, b) => b.year.localeCompare(a.year, undefined, { numeric: true }));
  return records;
}
