import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore, type DocumentReference, type Firestore } from "firebase-admin/firestore";

interface MatchingMember {
  path: string;
  role: string;
  publicContactEmail: string;
  ref: DocumentReference;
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
      "Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY (or emulator host env vars) before running cleanup."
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

async function clearEmails(db: Firestore, targets: MatchingMember[], batchSize = 400): Promise<void> {
  for (let i = 0; i < targets.length; i += batchSize) {
    const chunk = targets.slice(i, i + batchSize);
    const batch = db.batch();
    for (const item of chunk) {
      batch.update(item.ref, { publicContactEmail: null });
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
    `[clear-non-captain-emails] Mode: ${apply ? "APPLY (writes enabled)" : "DRY RUN (pass --apply to write)"}`
  );

  const app = initAdminApp();
  const db = getFirestore(app);

  const sportsSnap = await db.collection("sports").get();
  const matches: MatchingMember[] = [];
  let scanned = 0;

  for (const sportDoc of sportsSnap.docs) {
    const teamSnap = await db.collection(`sports/${sportDoc.id}/team`).get();
    for (const memberDoc of teamSnap.docs) {
      scanned += 1;
      const role = String(memberDoc.get("role") ?? "Member");
      const rawEmail = memberDoc.get("publicContactEmail");
      if (role !== "Captain" && typeof rawEmail === "string" && rawEmail.trim() !== "") {
        matches.push({
          path: memberDoc.ref.path,
          role,
          publicContactEmail: rawEmail,
          ref: memberDoc.ref,
        });
      }
    }
  }

  console.log(
    `[clear-non-captain-emails] Scanned ${scanned} team member(s); found ${matches.length} non-Captain member(s) with publicContactEmail.`
  );

  for (const item of matches) {
    console.log(`  - ${item.path} (role=${item.role}, email=${item.publicContactEmail})`);
  }

  if (apply && matches.length > 0) {
    await clearEmails(db, matches);
    console.log(`[clear-non-captain-emails] Cleared publicContactEmail on ${matches.length} document(s).`);
  }
}

main().catch((err) => {
  console.error("[clear-non-captain-emails] Failed:", err);
  process.exit(1);
});
