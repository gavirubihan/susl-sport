import { existsSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { cert, getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore } from "firebase-admin/firestore";
import {
  CLEAN_PRESETS,
  CLEAN_SCOPE_META,
  getDatabaseOverview,
  parseCleanDbArgs,
  parseSportList,
  runCleanDb,
  type CleanDbReport,
  type CleanScope,
} from "./lib/cleanDbCore";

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
  const isEmulator = Boolean(
    process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST
  );
  const projectId =
    process.env.FIREBASE_PROJECT_ID ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ||
    (isEmulator ? "demo-susl-sports" : "");

  if (getApps().length > 0) {
    return { app: getApp(), projectId, isEmulator };
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const rawPrivateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (isEmulator && (!clientEmail || !rawPrivateKey)) {
    return {
      app: initializeApp({ projectId: projectId || "demo-susl-sports" }),
      projectId: projectId || "demo-susl-sports",
      isEmulator,
    };
  }

  if (!projectId || !clientEmail || !rawPrivateKey) {
    throw new Error(
      "Missing Firebase Admin credentials. Set FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, and FIREBASE_PRIVATE_KEY in .env.local (or start the local emulator)."
    );
  }

  const app = initializeApp({
    credential: cert({
      projectId,
      clientEmail,
      privateKey: rawPrivateKey.replace(/\\n/g, "\n"),
    }),
  });
  return { app, projectId, isEmulator };
}

function printHelp() {
  console.log(`
SUSL Sports Portal — Database Cleanup CLI (dry-run by default)

Usage:
  pnpm clean:db                                   # Interactive menu
  pnpm clean:db -- <options>                      # Dry-run preview
  pnpm clean:db -- <options> --apply --allow-prod --confirm=<projectId>

Individual Scopes:
  --registrations           Delete student sport registrations (registrations/*)
  --rosters, --team         Delete team members & private contacts (team/* + teamPrivate/*)
  --reset-roster-defs       Remove custom squads & restore Men's/Women's default rosters
  --events                  Delete matches & announcements (sports/{id}/events/*)
  --timetables              Delete practice schedules (sports/{id}/practiceSessions/*)
  --history                 Delete archived season rosters (team_history/*)
  --assignments             Delete Sport Admin assignments & resync Auth custom claims
  --students                Delete students/* & student Auth accounts (Super Admins protected)
  --logs                    Delete activityLog/*, otpVerifications/*, and rateLimits/*
  --sports                  Delete sport doc(s), ALL subcollections & dependent records

Presets:
  --events-and-timetables   Same as --events --timetables
  --all-sport-data          Clean registrations, rosters, history, events, timetables,
                            assignments, and logs (keeps sports catalog & student accounts)
  --full-reset              Clean all operational data + student Auth accounts & restore
                            default Men's/Women's rosters (keeps sports catalog & Super Admins)

Filtering & Safety Options:
  --sport=<slug1,slug2>     Restrict sport-scoped operations (e.g. --sport=football,cricket)
  --apply                   Actually execute deletions (omit for safe dry-run preview)
  --allow-prod              Required when --apply targets a live (non-emulator) project
  --confirm=<projectId>     Required on live projects (must match FIREBASE_PROJECT_ID)
  --interactive, -i         Launch guided interactive prompt
  --help, -h                Show this help message

Protected (never deleted):
  superAdmins/* documents and Firebase Auth accounts with role="superAdmin".

Examples:
  pnpm clean:db -- --events-and-timetables
  pnpm clean:db -- --rosters --sport=football
  pnpm clean:db -- --registrations --apply --allow-prod --confirm=susl-sports
  pnpm clean:db -- --full-reset --apply --allow-prod --confirm=susl-sports
`);
}

function printReport(report: CleanDbReport) {
  const c = report.counts;
  const targetLabel = report.isEmulator
    ? `EMULATOR (${report.projectId})`
    : `PRODUCTION (${report.projectId})`;

  console.log("");
  console.log(`=== Clean DB Report [${report.mode.toUpperCase()}] ===`);
  console.log(`Target:  ${targetLabel}`);
  console.log(`Scopes:  ${report.scopes.join(", ")}`);
  console.log(
    `Sports:  ${report.sportsFilter.length > 0 ? report.sportsFilter.join(", ") : `ALL (${report.targetSports.length})`}`
  );
  console.log("--------------------------------------------");

  const rows: Array<[string, number]> = [
    ["Registrations", c.registrations],
    ["Team members (team/*)", c.team],
    ["Team private contacts", c.teamPrivate],
    ["Custom roster defs removed", c.customRosterDefsRemoved],
    ["Default roster defs restored", c.defaultRosterDefsRestored],
    ["Events", c.events],
    ["Practice timetable sessions", c.timetables],
    ["Team history snapshots", c.history],
    ["Admin assignments", c.assignments],
    ["Student docs (students/*)", c.students],
    ["Auth student users deleted", c.authUsersDeleted],
    ["Auth admin claims resynced", c.authClaimsResynced],
    ["Activity log entries", c.activityLog],
    ["OTP verification entries", c.otpVerifications],
    ["Rate limit counters", c.rateLimits],
    ["Sports docs", c.sports],
  ];

  let printedAny = false;
  for (const [label, value] of rows) {
    if (value > 0) {
      console.log(`  ${label.padEnd(32)} ${value}`);
      printedAny = true;
    }
  }
  if (!printedAny) {
    console.log("  No matching documents or Auth users found.");
  }

  console.log("--------------------------------------------");
  console.log(`  Total Firestore docs affected:   ${report.totalDocsAffected}`);
  console.log(`  Super Admins protected:          ${c.superAdminsProtected}`);

  if (report.warnings.length > 0) {
    console.log("\nWarnings:");
    for (const w of report.warnings) {
      console.log(`  - ${w}`);
    }
  }

  if (report.mode === "dry-run" && (report.totalDocsAffected > 0 || c.authUsersDeleted > 0)) {
    console.log(
      `\nDry-run only — nothing was deleted. Re-run with --apply${
        report.isEmulator ? "" : ` --allow-prod --confirm=${report.projectId}`
      } to execute.`
    );
  }
  console.log("");
}

async function runInteractive(
  db: ReturnType<typeof getFirestore>,
  auth: ReturnType<typeof getAuth>,
  projectId: string,
  isEmulator: boolean
) {
  const rl = createInterface({ input, output });
  try {
    console.log("\nLoading current database counts...");
    const overview = await getDatabaseOverview(db);

    console.log(
      `\n=== SUSL Sports Database Cleanup (${isEmulator ? `EMULATOR: ${projectId}` : `PRODUCTION: ${projectId}`}) ===`
    );
    console.log("Super Admins are ALWAYS protected and never deleted.\n");

    const menuItems: Array<{ num: number; label: string; info: string; scopes: CleanScope[] }> = [
      {
        num: 1,
        label: CLEAN_SCOPE_META[0].label,
        info: `${overview.registrations} docs`,
        scopes: ["registrations"],
      },
      {
        num: 2,
        label: CLEAN_SCOPE_META[1].label,
        info: `${overview.team} team + ${overview.teamPrivate} private`,
        scopes: ["rosters"],
      },
      {
        num: 3,
        label: CLEAN_SCOPE_META[2].label,
        info: `${overview.rosterDefs} current defs`,
        scopes: ["roster-defs"],
      },
      {
        num: 4,
        label: CLEAN_SCOPE_META[3].label,
        info: `${overview.events} docs`,
        scopes: ["events"],
      },
      {
        num: 5,
        label: CLEAN_SCOPE_META[4].label,
        info: `${overview.timetables} docs`,
        scopes: ["timetables"],
      },
      {
        num: 6,
        label: CLEAN_SCOPE_META[5].label,
        info: `${overview.history} docs`,
        scopes: ["history"],
      },
      {
        num: 7,
        label: CLEAN_SCOPE_META[6].label,
        info: `${overview.assignments} docs`,
        scopes: ["assignments"],
      },
      {
        num: 8,
        label: CLEAN_SCOPE_META[7].label,
        info: `${overview.students} docs + Auth students`,
        scopes: ["students"],
      },
      {
        num: 9,
        label: CLEAN_SCOPE_META[8].label,
        info: `${overview.logs} docs`,
        scopes: ["logs"],
      },
      {
        num: 10,
        label: CLEAN_SCOPE_META[9].label,
        info: `${overview.sportsCount} sports (CASCADE)`,
        scopes: ["sports"],
      },
      {
        num: 11,
        label: "Preset: Events & Timetables",
        info: `${overview.events + overview.timetables} docs`,
        scopes: [...CLEAN_PRESETS["events-and-timetables"]],
      },
      {
        num: 12,
        label: "Preset: All Sport Operational Data",
        info: "keeps sports catalog & students",
        scopes: [...CLEAN_PRESETS["all-sport-data"]],
      },
      {
        num: 13,
        label: "Preset: Full Reset (Keep Sports & Super Admins)",
        info: "wipes students + all operational data",
        scopes: [...CLEAN_PRESETS["full-reset"]],
      },
    ];

    for (const item of menuItems) {
      console.log(`  ${String(item.num).padStart(2)}) ${item.label.padEnd(48)} (${item.info})`);
    }
    console.log("");

    const choiceRaw = (
      await rl.question("Select option numbers (comma-separated, e.g. 4,5 or 11), or q to quit: ")
    ).trim();
    if (!choiceRaw || choiceRaw.toLowerCase() === "q") {
      console.log("Cancelled.");
      return;
    }

    const selectedSet = new Set<CleanScope>();
    for (const part of choiceRaw.split(",")) {
      const n = Number.parseInt(part.trim(), 10);
      const match = menuItems.find((m) => m.num === n);
      if (!match) {
        console.log(`Invalid selection "${part.trim()}". Cancelled.`);
        return;
      }
      for (const s of match.scopes) selectedSet.add(s);
    }
    const scopes = Array.from(selectedSet);

    let sports: string[] = [];
    const hasSportScoped = scopes.some((s) => s !== "students" && s !== "logs");
    if (hasSportScoped && overview.sportIds.length > 0) {
      console.log(`\nAvailable sports: ${overview.sportIds.join(", ")}`);
      const sportRaw = (
        await rl.question("Filter by sport slug(s) (comma-separated, or press Enter for ALL): ")
      ).trim();
      if (sportRaw) {
        sports = parseSportList(sportRaw);
      }
    }

    const deps = {
      db,
      auth,
      serverTimestamp: () => FieldValue.serverTimestamp(),
      authEmailDomain: process.env.NEXT_PUBLIC_AUTH_EMAIL_DOMAIN,
    };

    // Always run a dry-run preview first
    const preview = await runCleanDb(
      {
        scopes,
        sports,
        apply: false,
        allowProd: false,
        isEmulator,
        projectId,
      },
      deps
    );
    printReport(preview);

    if (
      preview.totalDocsAffected === 0 &&
      preview.counts.authUsersDeleted === 0 &&
      preview.counts.defaultRosterDefsRestored === 0
    ) {
      console.log("Nothing to clean.");
      return;
    }

    const expectedToken = isEmulator ? "DELETE" : projectId;
    const confirmRaw = (
      await rl.question(`Type "${expectedToken}" to permanently apply these changes (Enter to abort): `)
    ).trim();

    if (confirmRaw !== expectedToken) {
      console.log("Confirmation did not match. Aborted with no changes made.");
      return;
    }

    const applied = await runCleanDb(
      {
        scopes,
        sports,
        apply: true,
        allowProd: !isEmulator,
        isEmulator,
        projectId,
        confirmedProjectId: isEmulator ? null : confirmRaw,
      },
      deps
    );
    printReport(applied);
    console.log("Cleanup completed successfully.");
  } finally {
    rl.close();
  }
}

async function main() {
  loadEnvLocal();
  const parsed = parseCleanDbArgs(process.argv.slice(2));

  if (parsed.help) {
    printHelp();
    return;
  }

  const { app, projectId, isEmulator } = initAdminApp();
  const db = getFirestore(app);
  const auth = getAuth(app);

  if (parsed.interactive && parsed.scopes.length === 0) {
    await runInteractive(db, auth, projectId, isEmulator);
    return;
  }

  const report = await runCleanDb(
    {
      scopes: parsed.scopes,
      sports: parsed.sports,
      apply: parsed.apply,
      allowProd: parsed.allowProd,
      isEmulator,
      projectId,
      confirmedProjectId: parsed.confirmedProjectId,
    },
    {
      db,
      auth,
      serverTimestamp: () => FieldValue.serverTimestamp(),
      authEmailDomain: process.env.NEXT_PUBLIC_AUTH_EMAIL_DOMAIN,
    }
  );
  printReport(report);
}

main().catch((err) => {
  console.error("[clean-db] Error:", err instanceof Error ? err.message : err);
  process.exit(1);
});
