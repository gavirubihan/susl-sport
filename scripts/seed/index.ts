import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

interface SeedDomain {
  name: string;
  file: string;
}

/**
 * Ordered list of domain seed modules owned by M2–M6.
 * Each module exports an async `seed()` function. Missing modules are skipped
 * cleanly so this runner works while packages are merged incrementally.
 */
const SEED_DOMAINS: SeedDomain[] = [
  { name: "superAdmin (Madhu20021111)", file: "superAdmin.ts" },
  { name: "sports (JaniduViduranga)", file: "sports.ts" },
  { name: "roster (SahanLochana)", file: "roster.ts" },
  { name: "registrations (MokshaSBG)", file: "registrations.ts" },
  { name: "events (SKdevindi)", file: "events.ts" },
];

async function run() {
  const allowProd = process.argv.includes("--allow-prod");
  const isEmulator = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

  if (!isEmulator && !allowProd) {
    console.error(
      "[seed] Refusing to run without FIRESTORE_EMULATOR_HOST set.\n" +
        "[seed] Start the local emulator first, or pass --allow-prod if targeting a live project intentionally."
    );
    process.exit(1);
  }

  console.log(
    `[seed] Running seed pipeline (${isEmulator ? `emulator: ${process.env.FIRESTORE_EMULATOR_HOST}` : "LIVE project"})`
  );

  let executed = 0;
  let skipped = 0;

  for (const domain of SEED_DOMAINS) {
    const filePath = resolve(process.cwd(), "scripts", "seed", domain.file);
    if (!existsSync(filePath)) {
      console.log(`[seed] SKIP ${domain.name} — scripts/seed/${domain.file} not found yet.`);
      skipped += 1;
      continue;
    }

    const mod = (await import(pathToFileURL(filePath).href)) as {
      seed?: () => Promise<void>;
    };

    if (typeof mod.seed !== "function") {
      throw new Error(`scripts/seed/${domain.file} must export a named async function 'seed()'.`);
    }

    console.log(`[seed] RUN  ${domain.name}...`);
    await mod.seed();
    console.log(`[seed] DONE ${domain.name}`);
    executed += 1;
  }

  console.log(`[seed] Finished: ${executed} executed, ${skipped} skipped.`);
}

run().catch((err) => {
  console.error("[seed] Failed:", err);
  process.exit(1);
});
