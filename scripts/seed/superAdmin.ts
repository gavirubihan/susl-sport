import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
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

function isUserNotFound(err: unknown): boolean {
  return (
    typeof err === "object" &&
    err !== null &&
    "code" in err &&
    (err as { code?: string }).code === "auth/user-not-found"
  );
}

/**
 * Seeds the initial Super Admin account and sets its `{ role: "superAdmin" }` custom claim.
 * Runs via `scripts/seed/index.ts` (never imports `server-only`).
 */
export async function seed(): Promise<void> {
  const isEmulator = Boolean(
    process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST
  );
  const email = (process.env.SEED_SUPER_ADMIN_EMAIL || "superadmin@sab.ac.lk").trim().toLowerCase();
  const fullName = (process.env.SEED_SUPER_ADMIN_NAME || "Sports Center Director").trim();
  const password = process.env.SEED_SUPER_ADMIN_PASSWORD || (isEmulator ? "Admin@1234" : "");

  if (!password) {
    throw new Error(
      "SEED_SUPER_ADMIN_PASSWORD is required when seeding outside the local Firebase emulator."
    );
  }

  const app = initSeedAdminApp();
  const adminAuth = getAuth(app);
  const adminDb = getFirestore(app);

  let uid: string;
  try {
    const existing = await adminAuth.getUserByEmail(email);
    await adminAuth.updateUser(existing.uid, { displayName: fullName, password });
    uid = existing.uid;
  } catch (err) {
    if (!isUserNotFound(err)) throw err;
    const created = await adminAuth.createUser({
      email,
      password,
      displayName: fullName,
      emailVerified: true,
    });
    uid = created.uid;
  }

  await adminAuth.setCustomUserClaims(uid, { role: "superAdmin" });

  const ref = adminDb.doc(`superAdmins/${uid}`);
  const snap = await ref.get();
  await ref.set(
    {
      fullName,
      staffEmail: email,
      status: "active",
      ...(snap.exists ? {} : { createdAt: FieldValue.serverTimestamp() }),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true }
  );

  console.log(`[seed:superAdmin] Ready: ${email} (uid=${uid})`);
}
