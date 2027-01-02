import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore, Timestamp } from "firebase-admin/firestore";

function initSeedAdminApp() {
  if (getApps().length > 0) return getApp();

  const isEmulator = Boolean(
    process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST
  );
  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (isEmulator && (!clientEmail || !rawPrivateKey)) {
    return initializeApp({ projectId: projectId || "demo-susl-sports" });
  }

  if (!projectId || !clientEmail || !rawPrivateKey) {
    throw new Error(
      "Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY (or emulator host env vars) before seeding."
    );
  }

  return initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey: rawPrivateKey.replace(/\\n/g, "\n"),
    }),
  });
}

const SAMPLE_FOOTBALL_ROSTER = [
  {
    id: "seed-fb-captain",
    fullName: "Kasun Perera",
    position: "Midfielder",
    jerseyNumber: "10",
    faculty: "Faculty of Computing",
    batch: "3rd Year",
    role: "Captain",
    status: "active",
    rosterId: "male",
    gender: "Male",
    bio: "Leads the midfield and coordinates match strategy.",
    appearances: 24,
    preferredFoot: "Right",
    publicContactEmail: "22cis0275@ms.sab.ac.lk",
    linkedIndexNo: "22CIS0275",
    contactNumber: "0771234567",
  },
  {
    id: "seed-fb-vc",
    fullName: "Tharindu Bandara",
    position: "Defender",
    jerseyNumber: "4",
    faculty: "Faculty of Applied Sciences",
    batch: "3rd Year",
    role: "Vice Captain",
    status: "active",
    rosterId: "male",
    gender: "Male",
    bio: "Reliable center back and set-piece organizer.",
    appearances: 21,
    preferredFoot: "Left",
    publicContactEmail: null,
    linkedIndexNo: "22APP0112",
    contactNumber: "0712345678",
  },
] as const;

/**
 * Idempotently seeds Football roster (`team` + `teamPrivate`) and a 2024/2025 season snapshot.
 * Runs via `scripts/seed/index.ts` (never imports `server-only`).
 */
export async function seed(): Promise<void> {
  const app = initSeedAdminApp();
  const db = getFirestore(app);
  const addedBy = process.env.SEED_CREATED_BY || "seed-script";

  const batch = db.batch();
  for (const member of SAMPLE_FOOTBALL_ROSTER) {
    const { id, contactNumber, ...publicFields } = member;
    batch.set(
      db.doc(`sports/football/team/${id}`),
      {
        ...publicFields,
        joinDate: Timestamp.fromDate(new Date("2024-01-15T00:00:00.000Z")),
        addedBy,
      },
      { merge: true }
    );
    batch.set(
      db.doc(`sports/football/teamPrivate/${id}`),
      {
        contactNumber,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
  }
  await batch.commit();

  const historyRef = db.doc("team_history/football_2024-2025_male");
  const existing = await historyRef.get();
  if (!existing.exists) {
    await historyRef.set({
      id: "football_2024-2025_male",
      sportId: "football",
      sport: "Football",
      year: "2024/2025",
      yearSlug: "2024-2025",
      rosterId: "male",
      rosterName: "Men's Team",
      gender: "Male",
      createdAt: FieldValue.serverTimestamp(),
      savedBy: addedBy,
      memberCount: SAMPLE_FOOTBALL_ROSTER.length,
      members: SAMPLE_FOOTBALL_ROSTER.map((m, idx) => ({
        id: idx + 1,
        name: m.fullName,
        studentId: m.linkedIndexNo,
        position: m.position,
        category: m.role,
        jerseyNumber: m.jerseyNumber,
        gender: m.gender,
        faculty: m.faculty,
        batch: m.batch,
        contactNumber: m.contactNumber,
      })),
    });
  }

  console.log("[seed:roster] Done: football roster + 2024/2025 snapshot ready.");
}
