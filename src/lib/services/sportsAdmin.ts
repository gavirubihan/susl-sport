import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase/client";
import { DEFAULT_ROSTERS } from "@/lib/contracts/roster";
import {
  createSportSchema,
  setSportStatusSchema,
  sportAdminDetailsUpdateSchema,
  sportSlugSchema,
  superAdminSportUpdateSchema,
  toManagedSport,
  type CreateSportInput,
  type ManagedSport,
  type SportAdminDetailsUpdate,
  type SportStatus,
  type SuperAdminSportUpdate,
} from "@/lib/contracts/sports";

export interface SportCounts {
  registrationsCount: number;
  teamMembersCount: number;
}

export interface SystemTotals {
  totalSports: number;
  activeSports: number;
  activeRegistrations: number;
  activeStudents: number;
  activeAssignments: number;
}

export interface DeleteSportResult {
  deleted: true;
  counts: {
    assignmentsRevoked: number;
    registrationsDeleted: number;
    historyDeleted: number;
    subcollectionDocsDeleted: number;
    cloudinaryDeleted: boolean;
  };
}

function requireSignedInUser() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sign in required.");
  }
  return user;
}

export async function createSport(input: CreateSportInput): Promise<ManagedSport> {
  const user = requireSignedInUser();
  const parsed = createSportSchema.parse(input);
  const ref = doc(db, "sports", parsed.slug);

  const existing = await getDoc(ref);
  if (existing.exists()) {
    throw new Error(`A sport with slug "${parsed.slug}" already exists.`);
  }

  const batch = writeBatch(db);
  batch.set(ref, {
    ...parsed,
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  for (const roster of DEFAULT_ROSTERS) {
    batch.set(doc(db, `sports/${parsed.slug}/rosters`, roster.id), {
      ...roster,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();

  const snap = await getDoc(ref);
  return toManagedSport(snap.id, (snap.data() ?? {}) as Record<string, unknown>);
}

export async function updateSportDetails(
  sportId: string,
  patch: SuperAdminSportUpdate | SportAdminDetailsUpdate,
  opts: { asSuperAdmin?: boolean } = {}
): Promise<ManagedSport> {
  requireSignedInUser();
  const slug = sportSlugSchema.parse(sportId);
  const parsed = opts.asSuperAdmin
    ? superAdminSportUpdateSchema.parse(patch)
    : sportAdminDetailsUpdateSchema.parse(patch);

  const ref = doc(db, "sports", slug);
  await updateDoc(ref, {
    ...parsed,
    updatedAt: serverTimestamp(),
  });

  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error("Sport not found.");
  }
  return toManagedSport(snap.id, (snap.data() ?? {}) as Record<string, unknown>);
}

export async function setSportStatus(sportId: string, status: SportStatus): Promise<void> {
  requireSignedInUser();
  const slug = sportSlugSchema.parse(sportId);
  const parsed = setSportStatusSchema.parse({ status });
  await updateDoc(doc(db, "sports", slug), {
    status: parsed.status,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Repeats `DELETE /api/sports/[sportId]` while the server returns HTTP 202 (resumable cascade).
 */
export async function deleteSport(
  sportId: string,
  confirmName: string,
  maxAttempts = 20
): Promise<DeleteSportResult> {
  const user = requireSignedInUser();
  const slug = sportSlugSchema.parse(sportId);
  const token = await user.getIdToken();

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const res = await fetch(`/api/sports/${encodeURIComponent(slug)}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ confirmName }),
    });

    const json = (await res.json().catch(() => null)) as {
      ok?: boolean;
      data?: { deleted?: boolean; remaining?: string[]; counts?: DeleteSportResult["counts"] };
      error?: { message?: string };
    } | null;

    if (!res.ok || !json?.ok || !json.data) {
      throw new Error(json?.error?.message ?? "Failed to delete sport.");
    }

    if (res.status === 200 && json.data.deleted) {
      return {
        deleted: true,
        counts: json.data.counts ?? {
          assignmentsRevoked: 0,
          registrationsDeleted: 0,
          historyDeleted: 0,
          subcollectionDocsDeleted: 0,
          cloudinaryDeleted: false,
        },
      };
    }

    if (res.status !== 202) {
      break;
    }
  }

  throw new Error("Sport deletion did not finish within the maximum number of retry steps.");
}

export async function getManagedSport(sportId: string): Promise<ManagedSport | null> {
  const slug = sportSlugSchema.parse(sportId);
  const snap = await getDoc(doc(db, "sports", slug));
  if (!snap.exists()) {
    return null;
  }
  return toManagedSport(snap.id, (snap.data() ?? {}) as Record<string, unknown>);
}

/**
 * Super Admin query returning all sports (active and inactive), sorted by name.
 */
export async function listAllSportsAdmin(): Promise<ManagedSport[]> {
  const snap = await getDocs(collection(db, "sports"));
  const sports = snap.docs.map((d) =>
    toManagedSport(d.id, (d.data() ?? {}) as Record<string, unknown>)
  );
  sports.sort((a, b) => a.name.localeCompare(b.name));
  return sports;
}

/**
 * Sport Admin safe query fetching only assigned sport documents by slug.
 */
export async function listSportsByIds(sportIds: string[]): Promise<ManagedSport[]> {
  const uniqueIds = Array.from(new Set(sportIds.filter(Boolean)));
  const docs = await Promise.all(uniqueIds.map((id) => getManagedSport(id).catch(() => null)));
  const sports = docs.filter((item): item is ManagedSport => item !== null);
  sports.sort((a, b) => a.name.localeCompare(b.name));
  return sports;
}

export async function getSportCounts(sportId: string): Promise<SportCounts> {
  const slug = sportSlugSchema.parse(sportId);
  const [regsAgg, teamAgg] = await Promise.all([
    getCountFromServer(
      query(
        collection(db, "registrations"),
        where("sportId", "==", slug),
        where("status", "==", "active")
      )
    ),
    getCountFromServer(query(collection(db, `sports/${slug}/team`), where("status", "==", "active"))),
  ]);

  return {
    registrationsCount: regsAgg.data().count,
    teamMembersCount: teamAgg.data().count,
  };
}

export async function getSystemTotals(): Promise<SystemTotals> {
  const [totalSports, activeSports, activeRegs, activeStudents, activeAssignments] =
    await Promise.all([
      getCountFromServer(collection(db, "sports")),
      getCountFromServer(query(collection(db, "sports"), where("status", "==", "active"))),
      getCountFromServer(query(collection(db, "registrations"), where("status", "==", "active"))),
      getCountFromServer(query(collection(db, "students"), where("status", "==", "active"))),
      getCountFromServer(query(collection(db, "adminAssignments"), where("status", "==", "active"))),
    ]);

  return {
    totalSports: totalSports.data().count,
    activeSports: activeSports.data().count,
    activeRegistrations: activeRegs.data().count,
    activeStudents: activeStudents.data().count,
    activeAssignments: activeAssignments.data().count,
  };
}
