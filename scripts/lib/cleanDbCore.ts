export const CLEAN_SCOPES = [
  "registrations",
  "rosters",
  "roster-defs",
  "events",
  "timetables",
  "history",
  "assignments",
  "students",
  "logs",
  "sports",
] as const;

export type CleanScope = (typeof CLEAN_SCOPES)[number];

export const CLEAN_PRESETS = {
  "events-and-timetables": ["events", "timetables"],
  "all-sport-data": [
    "registrations",
    "rosters",
    "history",
    "events",
    "timetables",
    "assignments",
    "logs",
  ],
  "full-reset": [
    "registrations",
    "rosters",
    "roster-defs",
    "history",
    "events",
    "timetables",
    "assignments",
    "students",
    "logs",
  ],
} as const satisfies Record<string, readonly CleanScope[]>;

export type CleanPresetName = keyof typeof CLEAN_PRESETS;

export interface CleanScopeMeta {
  scope: CleanScope;
  label: string;
  description: string;
  sportScoped: boolean;
}

export const CLEAN_SCOPE_META: readonly CleanScopeMeta[] = [
  {
    scope: "registrations",
    label: "Registered members",
    description: "Student sport registrations (registrations/*)",
    sportScoped: true,
  },
  {
    scope: "rosters",
    label: "Team rosters",
    description: "Team members & private contacts (team/* + teamPrivate/*)",
    sportScoped: true,
  },
  {
    scope: "roster-defs",
    label: "Reset roster definitions",
    description: "Remove custom squads & restore default Men's / Women's Teams",
    sportScoped: true,
  },
  {
    scope: "events",
    label: "Events",
    description: "Matches and announcements (sports/{id}/events/*)",
    sportScoped: true,
  },
  {
    scope: "timetables",
    label: "Practice timetables",
    description: "Weekly training schedules (sports/{id}/practiceSessions/*)",
    sportScoped: true,
  },
  {
    scope: "history",
    label: "Team history",
    description: "Immutable archived season rosters (team_history/*)",
    sportScoped: true,
  },
  {
    scope: "assignments",
    label: "Sport Admin assignments",
    description: "Revoke admin assignments & resync Auth custom claims",
    sportScoped: true,
  },
  {
    scope: "students",
    label: "Student accounts",
    description: "Delete students/* & student Auth users (Super Admins protected)",
    sportScoped: false,
  },
  {
    scope: "logs",
    label: "Logs, OTPs & rate limits",
    description: "Clear activityLog/*, otpVerifications/*, rateLimits/*",
    sportScoped: false,
  },
  {
    scope: "sports",
    label: "Sports catalog (cascade)",
    description: "Delete sport doc(s), all subcollections & dependent records",
    sportScoped: true,
  },
];

export const DEFAULT_ROSTER_DEFS = [
  { id: "male", name: "Men's Team", gender: "Male", displayOrder: 1 },
  { id: "female", name: "Women's Team", gender: "Female", displayOrder: 2 },
] as const;

const SPORT_SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const BATCH_SIZE = 400;

export interface ParsedCleanArgs {
  scopes: CleanScope[];
  sports: string[]; // empty means all sports
  apply: boolean;
  allowProd: boolean;
  confirmedProjectId: string | null;
  interactive: boolean;
  help: boolean;
}

const FLAG_TO_SCOPE: Record<string, CleanScope> = {
  "--registrations": "registrations",
  "--rosters": "rosters",
  "--team": "rosters",
  "--reset-roster-defs": "roster-defs",
  "--roster-defs": "roster-defs",
  "--events": "events",
  "--timetables": "timetables",
  "--history": "history",
  "--assignments": "assignments",
  "--students": "students",
  "--logs": "logs",
  "--sports": "sports",
};

const GLOBAL_ONLY_SCOPES = new Set<CleanScope>(["students", "logs"]);

export function parseSportList(raw: string): string[] {
  const parts = raw
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  if (parts.length === 0) {
    throw new Error("Expected at least one sport slug for --sport (e.g. --sport=football,cricket).");
  }

  for (const slug of parts) {
    if (!SPORT_SLUG_REGEX.test(slug)) {
      throw new Error(
        `Invalid sport slug "${slug}". Slugs must use lowercase letters, digits, and hyphens only.`
      );
    }
  }

  return Array.from(new Set(parts));
}

export function parseCleanDbArgs(argv: string[]): ParsedCleanArgs {
  const scopeSet = new Set<CleanScope>();
  let sports: string[] = [];
  let apply = false;
  let allowProd = false;
  let confirmedProjectId: string | null = null;
  let interactive = false;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];

    if (arg === "--help" || arg === "-h") {
      help = true;
      continue;
    }
    if (arg === "--interactive" || arg === "-i") {
      interactive = true;
      continue;
    }
    if (arg === "--apply") {
      apply = true;
      continue;
    }
    if (arg === "--allow-prod") {
      allowProd = true;
      continue;
    }
    if (arg.startsWith("--confirm=")) {
      confirmedProjectId = arg.slice("--confirm=".length).trim() || null;
      continue;
    }
    if (arg === "--confirm") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error("Missing value for --confirm (expected Firebase project ID).");
      }
      confirmedProjectId = next.trim();
      i += 1;
      continue;
    }
    if (arg.startsWith("--sport=")) {
      sports = parseSportList(arg.slice("--sport=".length));
      continue;
    }
    if (arg === "--sport") {
      const next = argv[i + 1];
      if (!next || next.startsWith("-")) {
        throw new Error("Missing value for --sport (e.g. --sport=football,cricket).");
      }
      sports = parseSportList(next);
      i += 1;
      continue;
    }

    const mappedScope = FLAG_TO_SCOPE[arg];
    if (mappedScope) {
      scopeSet.add(mappedScope);
      continue;
    }

    if (arg.startsWith("--")) {
      const presetKey = arg.slice(2) as CleanPresetName;
      if (Object.prototype.hasOwnProperty.call(CLEAN_PRESETS, presetKey)) {
        for (const s of CLEAN_PRESETS[presetKey]) {
          scopeSet.add(s);
        }
        continue;
      }
    }

    throw new Error(`Unknown option "${arg}". Run with --help to see available options.`);
  }

  const scopes = CLEAN_SCOPES.filter((s) => scopeSet.has(s));

  if (!help && sports.length > 0 && scopes.length > 0) {
    const hasSportScoped = scopes.some((s) => !GLOBAL_ONLY_SCOPES.has(s));
    if (!hasSportScoped) {
      throw new Error(
        `--sport cannot be used with global-only scopes (${scopes.join(", ")}).`
      );
    }
  }

  // Default to interactive mode when invoked with no scope flags and not asking for help.
  if (!help && scopes.length === 0) {
    interactive = true;
  }

  return {
    scopes,
    sports,
    apply,
    allowProd,
    confirmedProjectId,
    interactive,
    help,
  };
}

// --- Minimal structural interfaces for dependency-injected Firestore & Auth ---

export interface DocRefLike {
  path: string;
  id: string;
}

export interface DocSnapLike {
  id: string;
  exists: boolean;
  ref: DocRefLike;
  data(): Record<string, unknown> | undefined;
  get(field: string): unknown;
}

export interface QuerySnapLike {
  docs: DocSnapLike[];
  empty: boolean;
  size: number;
}

export interface WriteBatchLike {
  delete(ref: DocRefLike): unknown;
  set(ref: DocRefLike, data: Record<string, unknown>): unknown;
  commit(): Promise<unknown>;
}

export interface FirestoreLike {
  doc(path: string): DocRefLike;
  collection(path: string): {
    get(): Promise<QuerySnapLike>;
  };
  batch(): WriteBatchLike;
}

export interface AuthUserLike {
  uid: string;
  email?: string;
  customClaims?: Record<string, unknown>;
}

export interface AuthLike {
  listUsers(maxResults?: number, pageToken?: string): Promise<{
    users: AuthUserLike[];
    pageToken?: string;
  }>;
  deleteUser(uid: string): Promise<void>;
  setCustomUserClaims(uid: string, claims: Record<string, unknown> | null): Promise<void>;
  revokeRefreshTokens(uid: string): Promise<void>;
}

export interface CleanDbDeps {
  db: FirestoreLike;
  auth: AuthLike;
  serverTimestamp: () => unknown;
  authEmailDomain?: string;
}

export interface CleanDbOptions {
  scopes: CleanScope[];
  sports?: string[];
  apply: boolean;
  allowProd: boolean;
  isEmulator: boolean;
  projectId: string;
  confirmedProjectId?: string | null;
}

export interface CleanDbCounts {
  registrations: number;
  team: number;
  teamPrivate: number;
  customRosterDefsRemoved: number;
  defaultRosterDefsRestored: number;
  events: number;
  timetables: number;
  history: number;
  assignments: number;
  students: number;
  authUsersDeleted: number;
  superAdminsProtected: number;
  authClaimsResynced: number;
  activityLog: number;
  otpVerifications: number;
  rateLimits: number;
  sports: number;
}

export interface CleanDbReport {
  mode: "apply" | "dry-run";
  projectId: string;
  isEmulator: boolean;
  scopes: CleanScope[];
  sportsFilter: string[];
  targetSports: string[];
  counts: CleanDbCounts;
  warnings: string[];
  totalDocsAffected: number;
}

export interface DatabaseOverviewCounts {
  sportsCount: number;
  sportIds: string[];
  registrations: number;
  team: number;
  teamPrivate: number;
  rosterDefs: number;
  events: number;
  timetables: number;
  history: number;
  assignments: number;
  students: number;
  superAdmins: number;
  logs: number;
}

function emptyCounts(): CleanDbCounts {
  return {
    registrations: 0,
    team: 0,
    teamPrivate: 0,
    customRosterDefsRemoved: 0,
    defaultRosterDefsRestored: 0,
    events: 0,
    timetables: 0,
    history: 0,
    assignments: 0,
    students: 0,
    authUsersDeleted: 0,
    superAdminsProtected: 0,
    authClaimsResynced: 0,
    activityLog: 0,
    otpVerifications: 0,
    rateLimits: 0,
    sports: 0,
  };
}

function makeBatchOps(db: FirestoreLike) {
  const ops: Array<(batch: WriteBatchLike) => void> = [];
  return {
    delete(ref: DocRefLike) {
      ops.push((b) => b.delete(ref));
    },
    set(ref: DocRefLike, data: Record<string, unknown>) {
      ops.push((b) => b.set(ref, data));
    },
    async flush() {
      for (let i = 0; i < ops.length; i += BATCH_SIZE) {
        const chunk = ops.slice(i, i + BATCH_SIZE);
        const batch = db.batch();
        for (const op of chunk) op(batch);
        await batch.commit();
      }
    },
  };
}

async function listAllAuthUsers(auth: AuthLike): Promise<AuthUserLike[]> {
  const all: AuthUserLike[] = [];
  let pageToken: string | undefined;
  do {
    const res = await auth.listUsers(1000, pageToken);
    all.push(...res.users);
    pageToken = res.pageToken;
  } while (pageToken);
  return all;
}

function matchesSportFilter(docSportId: string, sportFilterSet: Set<string> | null): boolean {
  if (!sportFilterSet) return true;
  return sportFilterSet.has(docSportId.toLowerCase());
}

/**
 * Fetches high-level document counts for interactive menu display.
 */
export async function getDatabaseOverview(db: FirestoreLike): Promise<DatabaseOverviewCounts> {
  const [sportsSnap, regsSnap, histSnap, assignSnap, stuSnap, saSnap, actSnap, otpSnap, rlSnap] =
    await Promise.all([
      db.collection("sports").get(),
      db.collection("registrations").get(),
      db.collection("team_history").get(),
      db.collection("adminAssignments").get(),
      db.collection("students").get(),
      db.collection("superAdmins").get(),
      db.collection("activityLog").get(),
      db.collection("otpVerifications").get(),
      db.collection("rateLimits").get(),
    ]);

  let team = 0;
  let teamPrivate = 0;
  let rosterDefs = 0;
  let events = 0;
  let timetables = 0;

  for (const sDoc of sportsSnap.docs) {
    const [tSnap, tpSnap, rSnap, eSnap, pSnap] = await Promise.all([
      db.collection(`sports/${sDoc.id}/team`).get(),
      db.collection(`sports/${sDoc.id}/teamPrivate`).get(),
      db.collection(`sports/${sDoc.id}/rosters`).get(),
      db.collection(`sports/${sDoc.id}/events`).get(),
      db.collection(`sports/${sDoc.id}/practiceSessions`).get(),
    ]);
    team += tSnap.size;
    teamPrivate += tpSnap.size;
    rosterDefs += rSnap.size;
    events += eSnap.size;
    timetables += pSnap.size;
  }

  return {
    sportsCount: sportsSnap.size,
    sportIds: sportsSnap.docs.map((d) => d.id).sort(),
    registrations: regsSnap.size,
    team,
    teamPrivate,
    rosterDefs,
    events,
    timetables,
    history: histSnap.size,
    assignments: assignSnap.size,
    students: stuSnap.size,
    superAdmins: saSnap.size,
    logs: actSnap.size + otpSnap.size + rlSnap.size,
  };
}

/**
 * Executes a safe, dry-run-by-default database cleanup with production guardrails.
 */
export async function runCleanDb(
  opts: CleanDbOptions,
  deps: CleanDbDeps
): Promise<CleanDbReport> {
  if (opts.scopes.length === 0) {
    throw new Error("Select at least one cleanup scope.");
  }

  if (opts.apply && !opts.isEmulator) {
    if (!opts.allowProd) {
      throw new Error(
        "Refusing to modify production Firestore without --allow-prod. Preview first without --apply, or pass --allow-prod --confirm=" +
          opts.projectId
      );
    }
    if (opts.confirmedProjectId !== opts.projectId) {
      throw new Error(
        `Production safety check failed: pass --confirm=${opts.projectId} to confirm deleting data in project "${opts.projectId}".`
      );
    }
  }

  const { db, auth, serverTimestamp } = deps;
  const scopeSet = new Set<CleanScope>(opts.scopes);
  const sportsFilter = opts.sports ? Array.from(new Set(opts.sports.map((s) => s.toLowerCase()))) : [];
  const sportFilterSet = sportsFilter.length > 0 ? new Set(sportsFilter) : null;

  const counts = emptyCounts();
  const warnings: string[] = [];

  if (sportFilterSet && (scopeSet.has("students") || scopeSet.has("logs"))) {
    const globalChosen = ["students", "logs"].filter((s) => scopeSet.has(s as CleanScope));
    warnings.push(
      `Global scope(s) (${globalChosen.join(", ")}) ignore --sport and apply to the entire database.`
    );
  }

  const sportsSnap = await db.collection("sports").get();
  const existingSportIds = sportsSnap.docs.map((d) => d.id).sort();
  const existingSportSet = new Set(existingSportIds);

  if (sportFilterSet) {
    for (const slug of sportFilterSet) {
      if (!existingSportSet.has(slug)) {
        warnings.push(`Sport "${slug}" does not currently exist in sports/*.`);
      }
    }
  }

  const targetSports = existingSportIds.filter((id) => matchesSportFilter(id, sportFilterSet));
  const deleteSports = scopeSet.has("sports");
  const deleteRegistrations = deleteSports || scopeSet.has("registrations");
  const deleteRosters = deleteSports || scopeSet.has("rosters");
  const resetRosterDefs = !deleteSports && scopeSet.has("roster-defs");
  const deleteEvents = deleteSports || scopeSet.has("events");
  const deleteTimetables = deleteSports || scopeSet.has("timetables");
  const deleteHistory = deleteSports || scopeSet.has("history");
  const deleteAssignments = deleteSports || scopeSet.has("assignments");
  const deleteStudents = scopeSet.has("students");
  const deleteLogs = scopeSet.has("logs");

  // Relational integrity warnings
  if (deleteRegistrations && !deleteAssignments && !deleteStudents) {
    warnings.push(
      "Cleaning registrations without assignments may leave Sport Admins without an active registration. Consider adding --assignments if needed."
    );
  }
  if (resetRosterDefs && !deleteRosters) {
    warnings.push(
      "Resetting roster definitions without cleaning team members may leave members referencing deleted custom rosters."
    );
  }
  if (deleteStudents && (!deleteRegistrations || !deleteAssignments)) {
    warnings.push(
      "Cleaning students without registrations/assignments can leave orphaned records. Consider --full-reset for a clean slate."
    );
  }

  const writer = makeBatchOps(db);

  // Load Super Admin UIDs once (ALWAYS protected).
  const superAdminsSnap = await db.collection("superAdmins").get();
  const superAdminUids = new Set(superAdminsSnap.docs.map((d) => d.id));
  counts.superAdminsProtected = superAdminUids.size;

  // 1. Sport-nested subcollections + sport docs
  const defaultRosterIds = new Set<string>(DEFAULT_ROSTER_DEFS.map((r) => r.id));

  for (const sportId of targetSports) {
    if (deleteRosters) {
      const [teamSnap, privateSnap] = await Promise.all([
        db.collection(`sports/${sportId}/team`).get(),
        db.collection(`sports/${sportId}/teamPrivate`).get(),
      ]);
      for (const d of teamSnap.docs) {
        writer.delete(d.ref);
        counts.team += 1;
      }
      for (const d of privateSnap.docs) {
        writer.delete(d.ref);
        counts.teamPrivate += 1;
      }
    }

    if (deleteSports) {
      const rosterDefsSnap = await db.collection(`sports/${sportId}/rosters`).get();
      for (const d of rosterDefsSnap.docs) {
        writer.delete(d.ref);
        counts.customRosterDefsRemoved += 1;
      }
    } else if (resetRosterDefs) {
      const rosterDefsSnap = await db.collection(`sports/${sportId}/rosters`).get();
      for (const d of rosterDefsSnap.docs) {
        if (!defaultRosterIds.has(d.id)) {
          writer.delete(d.ref);
          counts.customRosterDefsRemoved += 1;
        }
      }
      for (const def of DEFAULT_ROSTER_DEFS) {
        writer.set(db.doc(`sports/${sportId}/rosters/${def.id}`), {
          id: def.id,
          name: def.name,
          gender: def.gender,
          description: null,
          displayOrder: def.displayOrder,
          status: "active",
          createdBy: "clean-db-script",
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        counts.defaultRosterDefsRestored += 1;
      }
    }

    if (deleteEvents) {
      const evSnap = await db.collection(`sports/${sportId}/events`).get();
      for (const d of evSnap.docs) {
        writer.delete(d.ref);
        counts.events += 1;
      }
    }

    if (deleteTimetables) {
      const psSnap = await db.collection(`sports/${sportId}/practiceSessions`).get();
      for (const d of psSnap.docs) {
        writer.delete(d.ref);
        counts.timetables += 1;
      }
    }

    if (deleteSports) {
      writer.delete(db.doc(`sports/${sportId}`));
      counts.sports += 1;
    }
  }

  // 2. Top-level registrations
  if (deleteRegistrations) {
    const regsSnap = await db.collection("registrations").get();
    for (const d of regsSnap.docs) {
      const docSportId = String(d.data()?.sportId ?? "");
      if (matchesSportFilter(docSportId, sportFilterSet)) {
        writer.delete(d.ref);
        counts.registrations += 1;
      }
    }
  }

  // 3. Top-level team_history
  if (deleteHistory) {
    const histSnap = await db.collection("team_history").get();
    for (const d of histSnap.docs) {
      const docSportId = String(d.data()?.sportId ?? "");
      if (matchesSportFilter(docSportId, sportFilterSet)) {
        writer.delete(d.ref);
        counts.history += 1;
      }
    }
  }

  // 4. Top-level adminAssignments + Auth claim resync tracking
  const affectedAdmins = new Map<string, string>(); // indexNo -> studentUid
  const remainingActiveSportIdsByIndex = new Map<string, Set<string>>();

  if (deleteAssignments) {
    const assignSnap = await db.collection("adminAssignments").get();
    for (const d of assignSnap.docs) {
      const data = d.data() ?? {};
      const docSportId = String(data.sportId ?? "");
      const indexNo = String(data.indexNo ?? "").trim().toUpperCase();
      const studentUid = typeof data.studentUid === "string" ? data.studentUid.trim() : "";

      if (matchesSportFilter(docSportId, sportFilterSet)) {
        writer.delete(d.ref);
        counts.assignments += 1;
        if (indexNo && studentUid && !superAdminUids.has(studentUid)) {
          affectedAdmins.set(indexNo, studentUid);
        }
      } else if (data.status === "active" && indexNo && docSportId) {
        if (!remainingActiveSportIdsByIndex.has(indexNo)) {
          remainingActiveSportIdsByIndex.set(indexNo, new Set());
        }
        remainingActiveSportIdsByIndex.get(indexNo)!.add(docSportId);
      }
    }
  }

  // 5. Students + Firebase Auth student accounts (protect Super Admins!)
  const studentUidsToDelete = new Set<string>();
  if (deleteStudents) {
    const studentsSnap = await db.collection("students").get();
    for (const d of studentsSnap.docs) {
      writer.delete(d.ref);
      counts.students += 1;
      const uid = d.data()?.uid;
      if (typeof uid === "string" && uid.trim() && !superAdminUids.has(uid.trim())) {
        studentUidsToDelete.add(uid.trim());
      }
    }
  }

  // 6. Logs, OTP verifications, rate limits
  if (deleteLogs) {
    const [actSnap, otpSnap, rlSnap] = await Promise.all([
      db.collection("activityLog").get(),
      db.collection("otpVerifications").get(),
      db.collection("rateLimits").get(),
    ]);
    for (const d of actSnap.docs) {
      writer.delete(d.ref);
      counts.activityLog += 1;
    }
    for (const d of otpSnap.docs) {
      writer.delete(d.ref);
      counts.otpVerifications += 1;
    }
    for (const d of rlSnap.docs) {
      writer.delete(d.ref);
      counts.rateLimits += 1;
    }
  }

  // Identify Auth users to delete (students) and claims to resync (assignments).
  const authUidsToDelete = new Set<string>();
  const authUsersToResync: Array<{ uid: string; indexNo: string; sportIds: string[] }> = [];

  if (deleteStudents || affectedAdmins.size > 0) {
    const allUsers = await listAllAuthUsers(auth);
    const emailDomain = (deps.authEmailDomain ?? "").trim().toLowerCase();

    if (deleteStudents) {
      for (const user of allUsers) {
        const claims = user.customClaims ?? {};
        const isSuperAdminClaim = claims.role === "superAdmin";
        if (superAdminUids.has(user.uid) || isSuperAdminClaim) {
          superAdminUids.add(user.uid);
          continue;
        }
        const matchesStudentEmail =
          Boolean(emailDomain) &&
          typeof user.email === "string" &&
          user.email.toLowerCase().endsWith(`@${emailDomain}`);
        if (
          studentUidsToDelete.has(user.uid) ||
          claims.role === "student" ||
          matchesStudentEmail
        ) {
          authUidsToDelete.add(user.uid);
        }
      }
      counts.superAdminsProtected = superAdminUids.size;
      counts.authUsersDeleted = authUidsToDelete.size;
    }

    if (affectedAdmins.size > 0) {
      const userByUid = new Map(allUsers.map((u) => [u.uid, u]));
      for (const [indexNo, uid] of affectedAdmins.entries()) {
        if (authUidsToDelete.has(uid) || superAdminUids.has(uid)) continue;
        const user = userByUid.get(uid);
        if (!user || user.customClaims?.role === "superAdmin") continue;
        const nextSportIds = Array.from(remainingActiveSportIdsByIndex.get(indexNo) ?? []).sort();
        authUsersToResync.push({ uid, indexNo, sportIds: nextSportIds });
      }
      counts.authClaimsResynced = authUsersToResync.length;
    }
  }

  // Execute writes only in APPLY mode.
  if (opts.apply) {
    await writer.flush();

    for (const item of authUsersToResync) {
      await auth.setCustomUserClaims(item.uid, {
        role: "student",
        indexNo: item.indexNo,
        sportIds: item.sportIds,
      });
      await auth.revokeRefreshTokens(item.uid);
    }

    for (const uid of authUidsToDelete) {
      await auth.deleteUser(uid);
    }
  }

  const totalDocsAffected =
    counts.registrations +
    counts.team +
    counts.teamPrivate +
    counts.customRosterDefsRemoved +
    counts.events +
    counts.timetables +
    counts.history +
    counts.assignments +
    counts.students +
    counts.activityLog +
    counts.otpVerifications +
    counts.rateLimits +
    counts.sports;

  return {
    mode: opts.apply ? "apply" : "dry-run",
    projectId: opts.projectId,
    isEmulator: opts.isEmulator,
    scopes: opts.scopes,
    sportsFilter,
    targetSports,
    counts,
    warnings,
    totalDocsAffected,
  };
}
