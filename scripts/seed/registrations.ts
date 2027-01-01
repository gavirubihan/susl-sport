import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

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

const SAMPLE_REGISTRATIONS = [
  {
    indexNo: "22CIS0275",
    sportId: "football",
    studentUid: "seed-stu-22cis0275",
    status: "active",
    fullName: "Kasun Perera",
    faculty: "Faculty of Computing",
    gender: "Male",
    universityEmail: "22cis0275@ms.sab.ac.lk",
    phone: "771234567",
  },
  {
    indexNo: "23CIS0142",
    sportId: "basketball",
    studentUid: "seed-stu-23cis0142",
    status: "active",
    fullName: "Nethmi Silva",
    faculty: "Faculty of Computing",
    gender: "Female",
    universityEmail: "23cis0142@ms.sab.ac.lk",
    phone: "714508821",
  },
  {
    indexNo: "22MGT0089",
    sportId: "cricket",
    studentUid: "seed-stu-22mgt0089",
    status: "active",
    fullName: "Ravindu Jayasena",
    faculty: "Faculty of Management Studies",
    gender: "Male",
    universityEmail: "22mgt0089@ms.sab.ac.lk",
    phone: "768821034",
  },
  {
    indexNo: "24COM0211",
    sportId: "badminton",
    studentUid: "seed-stu-24com0211",
    status: "cancelled",
    fullName: "Sajini Fernando",
    faculty: "Faculty of Computing",
    gender: "Female",
    universityEmail: "24com0211@ms.sab.ac.lk",
    phone: "756102298",
  },
] as const;

/**
 * Idempotently seeds sample registrations at composite doc IDs `{indexNo}_{sportId}`.
 * Runs via `scripts/seed/index.ts` (never imports `server-only`).
 */
export async function seed(): Promise<void> {
  const app = initSeedAdminApp();
  const db = getFirestore(app);

  let created = 0;
  let skipped = 0;

  for (const reg of SAMPLE_REGISTRATIONS) {
    const regId = `${reg.indexNo}_${reg.sportId}`;
    const ref = db.doc(`registrations/${regId}`);
    const snap = await ref.get();
    if (snap.exists) {
      skipped += 1;
      continue;
    }

    await ref.set({
      ...reg,
      registeredAt: FieldValue.serverTimestamp(),
      cancelledAt: reg.status === "cancelled" ? FieldValue.serverTimestamp() : null,
    });
    created += 1;
  }

  console.log(`[seed:registrations] Done: ${created} created, ${skipped} skipped.`);
}
