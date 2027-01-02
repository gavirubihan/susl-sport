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
  ROSTER_GENDERS,
  saveSeasonSnapshotSchema,
  toHistoryDocId,
  toSeasonHistoryRecord,
  toYearSlug,
  type HistoryMemberSnapshot,
  type RosterGender,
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
 * Saves an immutable yearly snapshot for a specific roster to
 * `team_history/{sportId}_{yearSlug}_{rosterId}`.
 * Firestore rules reject overwriting an existing season+roster snapshot.
 */
export async function saveSeasonSnapshot(
  sportId: string,
  year: string,
  rosterId: string
): Promise<SeasonHistoryRecord> {
  const user = requireSignedInUser();
  const parsed = saveSeasonSnapshotSchema.parse({ sportId, year, rosterId });
  const yearSlug = toYearSlug(parsed.year);
  const docId = toHistoryDocId(parsed.sportId, parsed.year, parsed.rosterId);
  const historyRef = doc(db, "team_history", docId);

  const [existing, sportSnap, rosterSnap, teamSnap, privateSnap] = await Promise.all([
    getDoc(historyRef),
    getDoc(doc(db, "sports", parsed.sportId)),
    getDoc(doc(db, `sports/${parsed.sportId}/rosters`, parsed.rosterId)),
    getDocs(
      query(collection(db, `sports/${parsed.sportId}/team`), where("status", "==", "active"))
    ),
    getDocs(collection(db, `sports/${parsed.sportId}/teamPrivate`)),
  ]);

  if (!sportSnap.exists()) {
    throw new Error("Sport not found.");
  }
  if (!rosterSnap.exists()) {
    throw new Error("Selected roster was not found.");
  }

  const rosterData = rosterSnap.data() ?? {};
  const rosterName = String(rosterData.name ?? parsed.rosterId);
  const rosterGender: RosterGender =
    typeof rosterData.gender === "string" &&
    (ROSTER_GENDERS as readonly string[]).includes(rosterData.gender)
      ? (rosterData.gender as RosterGender)
      : "Mixed";

  if (existing.exists()) {
    throw new Error(
      `Season ${parsed.year} for ${rosterName} has already been archived and cannot be overwritten.`
    );
  }

  const matchingDocs = teamSnap.docs.filter((d) => d.data()?.rosterId === parsed.rosterId);
  if (matchingDocs.length === 0) {
    throw new Error(`Add at least one active member to ${rosterName} before archiving.`);
  }

  const privateMap = new Map<string, string | null>();
  for (const d of privateSnap.docs) {
    const val = d.data()?.contactNumber;
    privateMap.set(d.id, typeof val === "string" ? val : null);
  }

  const members: HistoryMemberSnapshot[] = matchingDocs.map((d, idx) => {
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
    rosterId: parsed.rosterId,
    rosterName,
    gender: rosterGender,
    createdAt: serverTimestamp(),
    savedBy: user.displayName || user.uid,
    memberCount: members.length,
    members,
  });

  const created = await getDoc(historyRef);
  return toSeasonHistoryRecord(docId, (created.data() ?? {}) as Record<string, unknown>);
}

/**
 * Lists full historical snapshots for admins of `sportId` (newest year first, then roster name).
 */
export async function listHistory(sportId: string): Promise<SeasonHistoryRecord[]> {
  const slug = sportSlugSchema.parse(sportId);
  const snap = await getDocs(
    query(collection(db, "team_history"), where("sportId", "==", slug))
  );

  const records = snap.docs.map((d) =>
    toSeasonHistoryRecord(d.id, (d.data() ?? {}) as Record<string, unknown>)
  );

  records.sort((a, b) => {
    const yearDiff = b.year.localeCompare(a.year, undefined, { numeric: true });
    if (yearDiff !== 0) return yearDiff;
    if (a.rosterName && !b.rosterName) return -1;
    if (!a.rosterName && b.rosterName) return 1;
    return (a.rosterName ?? "").localeCompare(b.rosterName ?? "");
  });
  return records;
}
