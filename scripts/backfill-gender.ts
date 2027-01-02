import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, type DocumentReference, type Firestore } from "firebase-admin/firestore";

type Gender = "Male" | "Female";

interface UnresolvedRecord {
  path: string;
  reason: string;
}

function initAdminApp() {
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
      "Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY (or emulator host env vars) before running backfill."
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

function parseGender(value: unknown): Gender | null {
  return value === "Male" || value === "Female" ? value : null;
}

async function resolveStudentGender(
  db: Firestore,
  cache: Map<string, Gender | null>,
  indexNo: string
): Promise<{ gender: Gender | null; reason?: string }> {
  if (cache.has(indexNo)) {
    const cached = cache.get(indexNo) ?? null;
    return cached
      ? { gender: cached }
      : { gender: null, reason: `students/${indexNo} missing or has invalid gender` };
  }

  const snap = await db.doc(`students/${indexNo}`).get();
  if (!snap.exists) {
    cache.set(indexNo, null);
    return { gender: null, reason: `students/${indexNo} does not exist` };
  }

  const gender = parseGender(snap.get("gender"));
  cache.set(indexNo, gender);
  if (!gender) {
    return { gender: null, reason: `students/${indexNo} has missing or invalid gender` };
  }
  return { gender };
}

async function commitUpdates(
  db: Firestore,
  updates: Array<{ ref: DocumentReference; gender: Gender }>,
  batchSize = 400
): Promise<void> {
  for (let i = 0; i < updates.length; i += batchSize) {
    const chunk = updates.slice(i, i + batchSize);
    const batch = db.batch();
    for (const item of chunk) {
      batch.update(item.ref, { gender: item.gender });
    }
    await batch.commit();
  }
}

async function main() {
  const apply = process.argv.includes("--apply");
  const allowProd = process.argv.includes("--allow-prod");
  const isEmulator = Boolean(
    process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST
  );
  if (apply && !isEmulator && !allowProd) {
    throw new Error(
      "Refusing to mutate production Firestore without --allow-prod. Re-run with --apply --allow-prod."
    );
  }
  console.log(
    `[backfill-gender] Mode: ${apply ? "APPLY (writes enabled)" : "DRY RUN (pass --apply to write)"}`
  );

  const app = initAdminApp();
  const db = getFirestore(app);
  const studentGenderCache = new Map<string, Gender | null>();
  const unresolved: UnresolvedRecord[] = [];
  const pendingUpdates: Array<{ ref: DocumentReference; gender: Gender }> = [];

  // 1. Backfill registrations.gender from students/{indexNo}.gender
  const regSnap = await db.collection("registrations").get();
  let regAlreadySet = 0;
  let regToUpdate = 0;

  for (const doc of regSnap.docs) {
    if (parseGender(doc.get("gender")) !== null) {
      regAlreadySet += 1;
      continue;
    }

    const rawIndexNo = doc.get("indexNo");
    const indexNo = typeof rawIndexNo === "string" ? rawIndexNo.trim().toUpperCase() : "";
    if (!indexNo) {
      unresolved.push({ path: doc.ref.path, reason: "missing indexNo" });
      continue;
    }

    const resolved = await resolveStudentGender(db, studentGenderCache, indexNo);
    if (!resolved.gender) {
      unresolved.push({ path: doc.ref.path, reason: resolved.reason ?? "unresolved student gender" });
      continue;
    }

    regToUpdate += 1;
    pendingUpdates.push({ ref: doc.ref, gender: resolved.gender });
  }

  // 2. Backfill sports/{sportId}/team gender from students/{linkedIndexNo}.gender
  const sportsSnap = await db.collection("sports").get();
  let teamTotal = 0;
  let teamAlreadySet = 0;
  let teamToUpdate = 0;

  for (const sportDoc of sportsSnap.docs) {
    const teamSnap = await db.collection(`sports/${sportDoc.id}/team`).get();
    for (const memberDoc of teamSnap.docs) {
      teamTotal += 1;
      if (parseGender(memberDoc.get("gender")) !== null) {
        teamAlreadySet += 1;
        continue;
      }

      const rawLinked = memberDoc.get("linkedIndexNo");
      const linkedIndexNo =
        typeof rawLinked === "string" ? rawLinked.trim().toUpperCase() : "";
      if (!linkedIndexNo) {
        unresolved.push({ path: memberDoc.ref.path, reason: "missing linkedIndexNo" });
        continue;
      }

      const resolved = await resolveStudentGender(db, studentGenderCache, linkedIndexNo);
      if (!resolved.gender) {
        unresolved.push({
          path: memberDoc.ref.path,
          reason: resolved.reason ?? "unresolved student gender",
        });
        continue;
      }

      teamToUpdate += 1;
      pendingUpdates.push({ ref: memberDoc.ref, gender: resolved.gender });
    }
  }

  if (apply && pendingUpdates.length > 0) {
    await commitUpdates(db, pendingUpdates);
  }

  console.log(
    `[backfill-gender] Registrations: ${regSnap.size} total, ${regAlreadySet} already set, ${regToUpdate} ${apply ? "updated" : "to update"}.`
  );
  console.log(
    `[backfill-gender] Team members: ${teamTotal} total, ${teamAlreadySet} already set, ${teamToUpdate} ${apply ? "updated" : "to update"}.`
  );

  if (unresolved.length > 0) {
    console.log(`[backfill-gender] Unresolved records (${unresolved.length}):`);
    for (const item of unresolved) {
      console.log(`  - ${item.path}: ${item.reason}`);
    }
  } else {
    console.log("[backfill-gender] Unresolved records: 0");
  }
}

main().catch((err) => {
  console.error("[backfill-gender] Failed:", err);
  process.exit(1);
});
