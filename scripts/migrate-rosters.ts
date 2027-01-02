import { existsSync, readFileSync } from "node:fs";
import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { FieldValue, getFirestore } from "firebase-admin/firestore";

function loadEnvLocal() {
  if (!existsSync(".env.local")) return;
  const lines = readFileSync(".env.local", "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    if (process.env[key] !== undefined) continue;
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    process.env[key] = val;
  }
}

function initAdminApp() {
  if (getApps().length > 0) return getApp();
  const isEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);
  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (isEmulator && (!clientEmail || !rawPrivateKey)) {
    return initializeApp({ projectId: projectId || "demo-susl-sports" });
  }
  if (!projectId || !clientEmail || !rawPrivateKey) {
    throw new Error(
      "Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY (or FIRESTORE_EMULATOR_HOST)."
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

function normalizeGender(val: unknown): "Male" | "Female" | null {
  return val === "Male" || val === "Female" ? val : null;
}

const DEFAULT_ROSTERS = [
  { id: "male", name: "Men's Team", gender: "Male", displayOrder: 1 },
  { id: "female", name: "Women's Team", gender: "Female", displayOrder: 2 },
] as const;

/**
 * Idempotent Rev 3 Multi-Roster migration script (dry-run by default).
 *
 * Usage:
 *   npx tsx scripts/migrate-rosters.ts                        # dry-run
 *   npx tsx scripts/migrate-rosters.ts --apply                # emulator only
 *   npx tsx scripts/migrate-rosters.ts --apply --allow-prod   # production
 */
async function main() {
  loadEnvLocal();
  const args = new Set(process.argv.slice(2));
  const apply = args.has("--apply");
  const allowProd = args.has("--allow-prod");
  const isEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

  if (apply && !isEmulator && !allowProd) {
    throw new Error(
      "Refusing to mutate production Firestore without --allow-prod. Re-run with --apply --allow-prod."
    );
  }

  console.log(
    `[migrate-rosters] Mode: ${apply ? "APPLY" : "DRY-RUN"} | Target: ${isEmulator ? `emulator (${process.env.FIRESTORE_EMULATOR_HOST})` : "production"}`
  );

  const db = getFirestore(initAdminApp());

  // Load students map for lookups
  const studentsSnap = await db.collection("students").get();
  const studentMap = new Map<string, { gender: "Male" | "Female" | null; faculty: string | null }>();
  for (const sDoc of studentsSnap.docs) {
    const data = sDoc.data() ?? {};
    const faculty =
      typeof data.faculty === "string" && data.faculty.trim() ? data.faculty.trim() : null;
    studentMap.set(sDoc.id.toUpperCase(), {
      gender: normalizeGender(data.gender),
      faculty,
    });
  }

  // 1. Ensure default rosters for every sport
  const sportsSnap = await db.collection("sports").get();
  let rostersCreated = 0;
  for (const sportDoc of sportsSnap.docs) {
    for (const roster of DEFAULT_ROSTERS) {
      const ref = db.doc(`sports/${sportDoc.id}/rosters/${roster.id}`);
      const snap = await ref.get();
      if (!snap.exists) {
        rostersCreated += 1;
        if (apply) {
          await ref.set({
            id: roster.id,
            name: roster.name,
            gender: roster.gender,
            description: null,
            displayOrder: roster.displayOrder,
            status: "active",
            createdBy: "migrate-rosters-script",
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
      }
    }
  }

  // 2. Backfill registrations.gender and registrations.faculty from students
  const regsSnap = await db.collection("registrations").get();
  let regsUpdated = 0;
  const regGenderMap = new Map<string, "Male" | "Female" | null>();
  for (const rDoc of regsSnap.docs) {
    const data = rDoc.data() ?? {};
    const indexNo = String(data.indexNo ?? "").trim().toUpperCase();
    const student = studentMap.get(indexNo);
    const existingGender = normalizeGender(data.gender);
    const existingFaculty =
      typeof data.faculty === "string" && data.faculty.trim() ? data.faculty.trim() : null;

    const patch: Record<string, unknown> = {};
    if (existingGender === null && student?.gender) {
      patch.gender = student.gender;
    }
    if (existingFaculty === null && student?.faculty) {
      patch.faculty = student.faculty;
    }

    regGenderMap.set(rDoc.id, (patch.gender as "Male" | "Female" | undefined) ?? existingGender);

    if (Object.keys(patch).length > 0) {
      regsUpdated += 1;
      if (apply) {
        await rDoc.ref.update(patch);
      }
    }
  }

  // 3. Backfill sports/{sportId}/team gender & rosterId
  let teamUpdated = 0;
  const unresolved: string[] = [];

  for (const sportDoc of sportsSnap.docs) {
    const teamSnap = await db.collection(`sports/${sportDoc.id}/team`).get();
    for (const mDoc of teamSnap.docs) {
      const data = mDoc.data() ?? {};
      const linkedIndexNo =
        typeof data.linkedIndexNo === "string" ? data.linkedIndexNo.trim().toUpperCase() : "";
      const existingGender = normalizeGender(data.gender);
      const existingRosterId =
        typeof data.rosterId === "string" && data.rosterId.trim() ? data.rosterId.trim() : null;

      const resolvedGender =
        existingGender ??
        (linkedIndexNo ? regGenderMap.get(`${linkedIndexNo}_${sportDoc.id}`) ?? null : null) ??
        (linkedIndexNo ? studentMap.get(linkedIndexNo)?.gender ?? null : null);

      const resolvedRosterId =
        existingRosterId ??
        (resolvedGender === "Male" ? "male" : resolvedGender === "Female" ? "female" : null);

      const patch: Record<string, unknown> = {};
      if (existingGender === null && resolvedGender !== null) {
        patch.gender = resolvedGender;
      }
      if (existingRosterId === null && resolvedRosterId !== null) {
        patch.rosterId = resolvedRosterId;
      }

      if (resolvedGender === null || resolvedRosterId === null) {
        unresolved.push(`${sportDoc.id}/team/${mDoc.id} (${String(data.fullName ?? "unknown")})`);
      }

      if (Object.keys(patch).length > 0) {
        teamUpdated += 1;
        if (apply) {
          await mDoc.ref.update(patch);
        }
      }
    }
  }

  console.log(`[migrate-rosters] Summary (${apply ? "APPLIED" : "DRY-RUN"}):`);
  console.log(`  Default rosters created: ${rostersCreated}`);
  console.log(`  Registrations updated:   ${regsUpdated}`);
  console.log(`  Team members updated:    ${teamUpdated}`);
  console.log(`  Unresolved team members: ${unresolved.length}`);
  if (unresolved.length > 0) {
    console.log("  Please assign roster/gender manually for:");
    for (const item of unresolved) {
      console.log(`    - ${item}`);
    }
  }
}

main().catch((err) => {
  console.error("[migrate-rosters] Failed:", err);
  process.exit(1);
});
