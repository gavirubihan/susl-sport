import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  parseCleanDbArgs,
  runCleanDb,
  type AuthUserLike,
  type CleanDbDeps,
  type DocRefLike,
} from "../../scripts/lib/cleanDbCore";

function createMockEnv() {
  const docs = new Map<string, Record<string, unknown>>();
  const users = new Map<string, AuthUserLike>();
  const deletedUsers: string[] = [];
  const resyncedClaims: Array<{ uid: string; claims: Record<string, unknown> | null }> = [];
  const revokedTokens: string[] = [];

  const makeRef = (path: string): DocRefLike => ({
    path,
    id: path.split("/").pop()!,
  });

  const deps: CleanDbDeps = {
    serverTimestamp: () => "SERVER_TS",
    authEmailDomain: "auth.susl.internal",
    db: {
      doc: (path: string) => makeRef(path),
      collection: (prefix: string) => ({
        get: async () => {
          const matching = [...docs.entries()]
            .filter(([p]) => {
              if (!p.startsWith(`${prefix}/`)) return false;
              const rest = p.slice(prefix.length + 1);
              return rest.length > 0 && !rest.includes("/");
            })
            .map(([p, data]) => ({
              id: p.split("/").pop()!,
              exists: true,
              ref: makeRef(p),
              data: () => data,
              get: (field: string) => data[field],
            }));
          return {
            docs: matching,
            empty: matching.length === 0,
            size: matching.length,
          };
        },
      }),
      batch: () => {
        const ops: Array<() => void> = [];
        return {
          delete: (ref: DocRefLike) => {
            ops.push(() => docs.delete(ref.path));
          },
          set: (ref: DocRefLike, data: Record<string, unknown>) => {
            ops.push(() => docs.set(ref.path, { ...data }));
          },
          commit: async () => {
            for (const op of ops) op();
          },
        };
      },
    },
    auth: {
      listUsers: async () => ({ users: [...users.values()] }),
      deleteUser: async (uid: string) => {
        deletedUsers.push(uid);
        users.delete(uid);
      },
      setCustomUserClaims: async (uid: string, claims: Record<string, unknown> | null) => {
        resyncedClaims.push({ uid, claims });
        const existing = users.get(uid);
        if (existing) existing.customClaims = claims ?? undefined;
      },
      revokeRefreshTokens: async (uid: string) => {
        revokedTokens.push(uid);
      },
    },
  };

  return { docs, users, deletedUsers, resyncedClaims, revokedTokens, deps };
}

describe("scripts/lib/cleanDbCore", () => {
  let env: ReturnType<typeof createMockEnv>;

  beforeEach(() => {
    env = createMockEnv();
    vi.clearAllMocks();

    env.docs.set("superAdmins/sa-1", { status: "active" });
    env.docs.set("students/22CIS0001", { uid: "stu-1", fullName: "Kasun" });
    env.docs.set("students/22CIS0002", { uid: "stu-2", fullName: "Nethmi" });

    env.docs.set("sports/football", { name: "Football", status: "active" });
    env.docs.set("sports/football/rosters/male", { id: "male", name: "Men's Team", gender: "Male" });
    env.docs.set("sports/football/rosters/male-a", { id: "male-a", name: "Men's A", gender: "Male" });
    env.docs.set("sports/football/team/m1", { rosterId: "male", fullName: "Kasun" });
    env.docs.set("sports/football/teamPrivate/m1", { contactNumber: "0771111111" });
    env.docs.set("sports/football/events/e1", { title: "Match 1" });
    env.docs.set("sports/football/practiceSessions/p1", { day: "Monday" });

    env.docs.set("sports/badminton", { name: "Badminton", status: "active" });
    env.docs.set("sports/badminton/rosters/female", { id: "female", name: "Women's Team", gender: "Female" });
    env.docs.set("sports/badminton/team/b1", { rosterId: "female", fullName: "Nethmi" });
    env.docs.set("sports/badminton/teamPrivate/b1", { contactNumber: "0772222222" });
    env.docs.set("sports/badminton/events/be1", { title: "Open Day" });
    env.docs.set("sports/badminton/practiceSessions/bp1", { day: "Tuesday" });

    env.docs.set("registrations/22CIS0001_football", { sportId: "football", indexNo: "22CIS0001", status: "active" });
    env.docs.set("registrations/22CIS0002_badminton", { sportId: "badminton", indexNo: "22CIS0002", status: "active" });

    env.docs.set("adminAssignments/22CIS0001_football", {
      sportId: "football",
      indexNo: "22CIS0001",
      studentUid: "stu-1",
      status: "active",
    });
    env.docs.set("adminAssignments/22CIS0001_badminton", {
      sportId: "badminton",
      indexNo: "22CIS0001",
      studentUid: "stu-1",
      status: "active",
    });

    env.docs.set("team_history/football_2025-2026_male", { sportId: "football", year: "2025/2026" });
    env.docs.set("team_history/badminton_2025-2026_female", { sportId: "badminton", year: "2025/2026" });

    env.docs.set("activityLog/log1", { action: "sport.update" });
    env.docs.set("otpVerifications/otp1", { indexNo: "22CIS0001" });
    env.docs.set("rateLimits/rl1", { count: 3 });

    env.users.set("sa-1", { uid: "sa-1", email: "admin@sab.ac.lk", customClaims: { role: "superAdmin" } });
    env.users.set("stu-1", { uid: "stu-1", email: "22cis0001@auth.susl.internal", customClaims: { role: "student", indexNo: "22CIS0001", sportIds: ["football", "badminton"] } });
    env.users.set("stu-2", { uid: "stu-2", email: "22cis0002@auth.susl.internal", customClaims: { role: "student", indexNo: "22CIS0002", sportIds: [] } });
  });

  it("parses flags, presets, sport filters, and rejects unknown or invalid flags", () => {
    const empty = parseCleanDbArgs([]);
    expect(empty.interactive).toBe(true);

    const preset = parseCleanDbArgs(["--events-and-timetables", "--sport=football,badminton"]);
    expect(preset.scopes).toEqual(["events", "timetables"]);
    expect(preset.sports).toEqual(["football", "badminton"]);
    expect(preset.apply).toBe(false);

    const full = parseCleanDbArgs(["--full-reset", "--apply", "--allow-prod", "--confirm=susl-sports"]);
    expect(full.scopes).toContain("students");
    expect(full.scopes).toContain("roster-defs");
    expect(full.apply).toBe(true);
    expect(full.allowProd).toBe(true);
    expect(full.confirmedProjectId).toBe("susl-sports");

    expect(() => parseCleanDbArgs(["--unknown-flag"])).toThrow('Unknown option "--unknown-flag"');
    expect(() => parseCleanDbArgs(["--logs", "--sport=football"])).toThrow(
      "--sport cannot be used with global-only scopes"
    );
  });

  it("performs dry-run with accurate counts and zero mutations", async () => {
    const beforeSize = env.docs.size;
    const report = await runCleanDb(
      {
        scopes: ["registrations", "rosters", "events", "timetables"],
        sports: ["football"],
        apply: false,
        allowProd: false,
        isEmulator: false,
        projectId: "susl-sports",
      },
      env.deps
    );
    expect(report.mode).toBe("dry-run");
    expect(report.counts.registrations).toBe(1);
    expect(report.counts.team).toBe(1);
    expect(report.counts.teamPrivate).toBe(1);
    expect(report.counts.events).toBe(1);
    expect(report.counts.timetables).toBe(1);
    expect(env.docs.size).toBe(beforeSize);
    expect(env.deletedUsers).toEqual([]);
  });

  it("enforces production safety guards (--allow-prod and --confirm=<projectId>)", async () => {
    await expect(
      runCleanDb(
        {
          scopes: ["logs"],
          apply: true,
          allowProd: false,
          isEmulator: false,
          projectId: "susl-sports",
        },
        env.deps
      )
    ).rejects.toThrow("--allow-prod");

    await expect(
      runCleanDb(
        {
          scopes: ["logs"],
          apply: true,
          allowProd: true,
          isEmulator: false,
          projectId: "susl-sports",
          confirmedProjectId: "wrong-project",
        },
        env.deps
      )
    ).rejects.toThrow("--confirm=susl-sports");
  });

  it("cleans paired team + teamPrivate, events, timetables, history, and registrations per sport", async () => {
    await runCleanDb(
      {
        scopes: ["registrations", "rosters", "events", "timetables", "history"],
        sports: ["football"],
        apply: true,
        allowProd: true,
        isEmulator: false,
        projectId: "susl-sports",
        confirmedProjectId: "susl-sports",
      },
      env.deps
    );

    expect(env.docs.has("registrations/22CIS0001_football")).toBe(false);
    expect(env.docs.has("sports/football/team/m1")).toBe(false);
    expect(env.docs.has("sports/football/teamPrivate/m1")).toBe(false);
    expect(env.docs.has("sports/football/events/e1")).toBe(false);
    expect(env.docs.has("sports/football/practiceSessions/p1")).toBe(false);
    expect(env.docs.has("team_history/football_2025-2026_male")).toBe(false);

    // Badminton data remains untouched
    expect(env.docs.has("registrations/22CIS0002_badminton")).toBe(true);
    expect(env.docs.has("sports/badminton/team/b1")).toBe(true);
    expect(env.docs.has("sports/badminton/teamPrivate/b1")).toBe(true);
    expect(env.docs.has("sports/badminton/events/be1")).toBe(true);
    expect(env.docs.has("sports/badminton/practiceSessions/bp1")).toBe(true);
    expect(env.docs.has("team_history/badminton_2025-2026_female")).toBe(true);
  });

  it("resets custom roster definitions and restores defaults (male & female)", async () => {
    await runCleanDb(
      {
        scopes: ["roster-defs"],
        sports: ["football"],
        apply: true,
        allowProd: false,
        isEmulator: true,
        projectId: "demo-susl-sports",
      },
      env.deps
    );

    expect(env.docs.has("sports/football/rosters/male-a")).toBe(false);
    expect(env.docs.has("sports/football/rosters/male")).toBe(true);
    expect(env.docs.has("sports/football/rosters/female")).toBe(true);
  });

  it("deletes scoped adminAssignments, resyncs remaining sportIds claims, and revokes tokens", async () => {
    await runCleanDb(
      {
        scopes: ["assignments"],
        sports: ["football"],
        apply: true,
        allowProd: false,
        isEmulator: true,
        projectId: "demo-susl-sports",
      },
      env.deps
    );

    expect(env.docs.has("adminAssignments/22CIS0001_football")).toBe(false);
    expect(env.docs.has("adminAssignments/22CIS0001_badminton")).toBe(true);
    expect(env.resyncedClaims).toEqual([
      {
        uid: "stu-1",
        claims: { role: "student", indexNo: "22CIS0001", sportIds: ["badminton"] },
      },
    ]);
    expect(env.revokedTokens).toEqual(["stu-1"]);
  });

  it("deletes student docs & Auth accounts while strictly protecting Super Admins", async () => {
    const report = await runCleanDb(
      {
        scopes: ["students", "logs"],
        apply: true,
        allowProd: false,
        isEmulator: true,
        projectId: "demo-susl-sports",
      },
      env.deps
    );

    expect(report.counts.students).toBe(2);
    expect(report.counts.authUsersDeleted).toBe(2);
    expect(report.counts.superAdminsProtected).toBe(1);
    expect(env.deletedUsers.sort()).toEqual(["stu-1", "stu-2"]);
    expect(env.docs.has("superAdmins/sa-1")).toBe(true);
    expect(env.users.has("sa-1")).toBe(true);
    expect(env.docs.has("activityLog/log1")).toBe(false);
    expect(env.docs.has("otpVerifications/otp1")).toBe(false);
    expect(env.docs.has("rateLimits/rl1")).toBe(false);
  });

  it("cascades deleting a sport along with its subcollections and dependent records", async () => {
    await runCleanDb(
      {
        scopes: ["sports"],
        sports: ["football"],
        apply: true,
        allowProd: false,
        isEmulator: true,
        projectId: "demo-susl-sports",
      },
      env.deps
    );

    expect(env.docs.has("sports/football")).toBe(false);
    expect(env.docs.has("sports/football/rosters/male")).toBe(false);
    expect(env.docs.has("sports/football/team/m1")).toBe(false);
    expect(env.docs.has("sports/football/teamPrivate/m1")).toBe(false);
    expect(env.docs.has("sports/football/events/e1")).toBe(false);
    expect(env.docs.has("sports/football/practiceSessions/p1")).toBe(false);
    expect(env.docs.has("registrations/22CIS0001_football")).toBe(false);
    expect(env.docs.has("adminAssignments/22CIS0001_football")).toBe(false);
    expect(env.docs.has("team_history/football_2025-2026_male")).toBe(false);
    expect(env.docs.has("sports/badminton")).toBe(true);
    expect(env.docs.has("superAdmins/sa-1")).toBe(true);
  });
});
