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

/**
 * Idempotently seeds sample Football practice sessions, upcoming/past events,
 * and one active `adminAssignments` record.
 * Runs via `scripts/seed/index.ts` (never imports `server-only`).
 */
export async function seed(): Promise<void> {
  const app = initSeedAdminApp();
  const db = getFirestore(app);
  const actorUid = process.env.SEED_CREATED_BY || "seed-script";

  const sessions = [
    {
      id: "seed-fb-mon",
      day: "Monday",
      startTime: "16:30",
      endTime: "18:30",
      startMinutes: 990,
      sessionType: "Training",
      location: "Main University Ground",
      notes: "Tactical drills and small-sided games.",
    },
    {
      id: "seed-fb-wed",
      day: "Wednesday",
      startTime: "06:30",
      endTime: "08:00",
      startMinutes: 390,
      sessionType: "Strength & Conditioning",
      location: "University Gym",
      notes: "Sprint mechanics and core conditioning.",
    },
    {
      id: "seed-fb-fri",
      day: "Friday",
      startTime: "16:00",
      endTime: "18:00",
      startMinutes: 960,
      sessionType: "Match Prep",
      location: "Main University Ground",
      notes: "Set pieces and matchday squad review.",
    },
  ];

  const batch = db.batch();
  for (const s of sessions) {
    const { id, ...data } = s;
    batch.set(db.doc(`sports/football/practiceSessions/${id}`), data, { merge: true });
  }

  const now = Date.now();
  batch.set(
    db.doc("sports/football/events/seed-fb-upcoming"),
    {
      title: "Inter-Faculty Football Championship Opener",
      type: "Match",
      date: Timestamp.fromMillis(now + 7 * 86_400_000),
      time: "15:30",
      location: "Main University Ground",
      description: "Opening fixture of the annual Inter-Faculty Championship.",
      status: "Scheduled",
      sportId: "football",
      sportName: "Football",
      isPosted: true,
      postImage: null,
      postedAt: FieldValue.serverTimestamp(),
      createdBy: actorUid,
    },
    { merge: true }
  );

  batch.set(
    db.doc("sports/football/events/seed-fb-past"),
    {
      title: "SUSL vs. Alumni Friendly",
      type: "Match",
      date: Timestamp.fromMillis(now - 14 * 86_400_000),
      time: "16:00",
      location: "Main University Ground",
      description: "Annual pre-season friendly match.",
      status: "Completed",
      sportId: "football",
      sportName: "Football",
      isPosted: true,
      postImage: null,
      postedAt: FieldValue.serverTimestamp(),
      createdBy: actorUid,
    },
    { merge: true }
  );

  batch.set(
    db.doc("adminAssignments/22CIS0275_football"),
    {
      indexNo: "22CIS0275",
      studentUid: "seed-stu-22cis0275",
      adminName: "Kasun Perera",
      sportId: "football",
      sportName: "Football",
      assignedBy: actorUid,
      status: "active",
      assignedAt: FieldValue.serverTimestamp(),
      revokedAt: null,
    },
    { merge: true }
  );

  await batch.commit();
  console.log("[seed:events] Done: 3 practice sessions, 2 events, 1 admin assignment ready.");
}
