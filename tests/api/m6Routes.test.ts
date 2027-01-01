import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Timestamp } from "firebase-admin/firestore";

const dbStore = new Map<string, Record<string, unknown>>();
const mockSyncSportIds = vi.fn(async (..._args: unknown[]) => []);
const mockRevokeRefreshTokens = vi.fn(async (..._args: unknown[]) => {});
const mockListActiveSportIds = vi.fn(async () => ["football", "badminton"]);
const mockRequireUser = vi.fn(async (..._args: unknown[]) => ({
  uid: "sa-1",
  role: "superAdmin" as "student" | "superAdmin",
  indexNo: undefined as string | undefined,
  sportIds: [] as string[],
}));
const mockRequireAdminOf = vi.fn(async (..._args: unknown[]) => ({
  uid: "sa-1",
  role: "superAdmin" as "student" | "superAdmin",
  indexNo: undefined as string | undefined,
  sportIds: [] as string[],
}));
const mockRequireSuperAdmin = vi.fn(async (..._args: unknown[]) => ({
  uid: "sa-1",
  role: "superAdmin" as const,
  sportIds: [] as string[],
}));
const mockRateLimit = vi.fn(async (..._args: unknown[]) => ({
  remaining: 9,
  resetAt: new Date(Date.now() + 3600_000),
}));

vi.mock("@/lib/server/auth", () => ({
  requireUser: (...args: unknown[]) => mockRequireUser(...args),
  requireAdminOf: (...args: unknown[]) => mockRequireAdminOf(...args),
  requireSuperAdmin: (...args: unknown[]) => mockRequireSuperAdmin(...args),
}));

vi.mock("@/lib/api/rateLimit", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/rateLimit")>();
  return {
    ...actual,
    rateLimit: (...args: unknown[]) => mockRateLimit(...args),
  };
});

vi.mock("@/lib/server/claims", () => ({
  syncSportIds: (...args: unknown[]) => mockSyncSportIds(...args),
}));

vi.mock("@/lib/server/sports", () => ({
  listActiveSportIds: () => mockListActiveSportIds(),
}));

function makeDocRef(path: string) {
  return {
    path,
    id: path.split("/").pop()!,
    get: async () => {
      const data = dbStore.get(path);
      return {
        exists: data !== undefined,
        id: path.split("/").pop()!,
        ref: makeDocRef(path),
        data: () => data,
        get: (field: string) => data?.[field],
      };
    },
    set: async (data: Record<string, unknown>) => {
      dbStore.set(path, { ...data });
    },
    update: async (patch: Record<string, unknown>) => {
      const existing = dbStore.get(path) ?? {};
      dbStore.set(path, { ...existing, ...patch });
    },
  };
}

type Filter = [string, string, unknown];

function runQuery(
  entries: Array<[string, Record<string, unknown>]>,
  filters: Filter[] = [],
  orderSpec?: { field: string; dir: "asc" | "desc" },
  maxResults?: number
) {
  const getDocs = () => {
    const matched = entries.filter(([, data]) =>
      filters.every(([field, op, val]) => {
        const cur = data[field];
        if (op === "==") return cur === val;
        if (op === ">=") {
          const curMs = cur instanceof Timestamp ? cur.toMillis() : Number(cur);
          const valMs = val instanceof Timestamp ? val.toMillis() : Number(val);
          return curMs >= valMs;
        }
        return false;
      })
    );

    if (orderSpec) {
      matched.sort(([, a], [, b]) => {
        const av = a[orderSpec.field];
        const bv = b[orderSpec.field];
        const am = av instanceof Timestamp ? av.toMillis() : Number(av ?? 0);
        const bm = bv instanceof Timestamp ? bv.toMillis() : Number(bv ?? 0);
        return orderSpec.dir === "asc" ? am - bm : bm - am;
      });
    }

    const sliced = maxResults !== undefined ? matched.slice(0, maxResults) : matched;
    return sliced.map(([path, data]) => ({
      id: path.split("/").pop()!,
      ref: makeDocRef(path),
      data: () => data,
      get: (field: string) => data[field],
    }));
  };

  return {
    where: (field: string, op: string, val: unknown) =>
      runQuery(entries, [...filters, [field, op, val]], orderSpec, maxResults),
    orderBy: (field: string, dir: "asc" | "desc" = "asc") =>
      runQuery(entries, filters, { field, dir }, maxResults),
    limit: (n: number) => runQuery(entries, filters, orderSpec, n),
    get: async () => {
      const docs = getDocs();
      return { docs, empty: docs.length === 0 };
    },
  };
}

vi.mock("@/lib/server/firebaseAdmin", () => ({
  adminAuth: {
    revokeRefreshTokens: (...args: unknown[]) => mockRevokeRefreshTokens(...args),
  },
  adminDb: {
    doc: (path: string) => makeDocRef(path),
    collection: (name: string) => ({
      ...runQuery(
        [...dbStore.entries()].filter(([path]) => {
          const rest = path.slice(name.length + 1);
          return path.startsWith(`${name}/`) && !rest.includes("/");
        })
      ),
      add: async (data: Record<string, unknown>) => {
        const id = `log-${dbStore.size + 1}`;
        dbStore.set(`${name}/${id}`, { ...data });
        return { id };
      },
    }),
    collectionGroup: (subName: string) =>
      runQuery(
        [...dbStore.entries()].filter(([path]) => path.includes(`/${subName}/`))
      ),
    batch: () => {
      const ops: Array<() => void> = [];
      return {
        update: (ref: { path: string }, patch: Record<string, unknown>) => {
          ops.push(() => {
            const existing = dbStore.get(ref.path) ?? {};
            dbStore.set(ref.path, { ...existing, ...patch });
          });
        },
        commit: async () => {
          for (const op of ops) op();
        },
      };
    },
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>) => {
      const tx = {
        get: async (ref: { path: string }) => {
          const data = dbStore.get(ref.path);
          return {
            exists: data !== undefined,
            get: (f: string) => data?.[f],
            data: () => data,
          };
        },
        set: (ref: { path: string }, data: Record<string, unknown>) => {
          dbStore.set(ref.path, { ...data });
        },
      };
      return fn(tx);
    },
  },
}));

import { DELETE as assignmentsDELETE, POST as assignmentsPOST } from "@/app/api/admin-assignments/route";
import { GET as eventsGET } from "@/app/api/events/route";
import { revokeAllForSport } from "@/lib/server/assignments";

const emptyCtx = { params: Promise.resolve({}) };

const FORBIDDEN_PUBLIC_KEYS = new Set([
  "createdBy",
  "postedAt",
  "indexNo",
  "studentId",
  "contactNumber",
  "phone",
  "universityEmail",
]);

function findForbiddenKeys(value: unknown, path = "$"): string[] {
  if (!value || typeof value !== "object") return [];
  if (Array.isArray(value)) {
    return value.flatMap((item, i) => findForbiddenKeys(item, `${path}[${i}]`));
  }
  const found: string[] = [];
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_PUBLIC_KEYS.has(k)) found.push(`${path}.${k}`);
    found.push(...findForbiddenKeys(v, `${path}.${k}`));
  }
  return found;
}

describe("M6 API routes & cross-member helpers", () => {
  beforeEach(() => {
    dbStore.clear();
    mockSyncSportIds.mockClear();
    mockRevokeRefreshTokens.mockClear();
    mockListActiveSportIds.mockClear();
    mockRequireUser.mockReset();
    mockRequireUser.mockResolvedValue({
      uid: "sa-1",
      role: "superAdmin",
      indexNo: undefined,
      sportIds: [],
    });
    mockRequireAdminOf.mockReset();
    mockRequireAdminOf.mockResolvedValue({
      uid: "sa-1",
      role: "superAdmin",
      indexNo: undefined,
      sportIds: [],
    });
    mockRequireSuperAdmin.mockReset();
    mockRequireSuperAdmin.mockResolvedValue({
      uid: "sa-1",
      role: "superAdmin",
      sportIds: [],
    });
    mockRateLimit.mockReset();
    mockRateLimit.mockResolvedValue({
      remaining: 9,
      resetAt: new Date(Date.now() + 3600_000),
    });

    dbStore.set("students/22CIS0275", {
      uid: "stu-1",
      fullName: "Kasun Perera",
      status: "active",
    });
    dbStore.set("students/22CIS0099", {
      uid: "stu-2",
      fullName: "Inactive Student",
      status: "suspended",
    });
    dbStore.set("sports/football", { name: "Football", status: "active" });
    dbStore.set("sports/badminton", { name: "Badminton", status: "active" });
    dbStore.set("registrations/22CIS0275_football", {
      indexNo: "22CIS0275",
      sportId: "football",
      studentUid: "stu-1",
      status: "active",
    });
  });

  it("POST /api/admin-assignments creates assignment, rejects duplicates (409), and reactivates revoked", async () => {
    const req = () =>
      new NextRequest("http://localhost:4000/api/admin-assignments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ indexNo: "22cis0275", sportId: "football" }),
      });

    const first = await assignmentsPOST(req(), emptyCtx);
    expect(first.status).toBe(200);
    const firstJson = await first.json();
    expect(firstJson.data.claimsRefreshRequired).toBe(true);
    expect(firstJson.data.assignment.id).toBe("22CIS0275_football");
    expect(mockSyncSportIds).toHaveBeenCalledWith("22CIS0275");

    const dup = await assignmentsPOST(req(), emptyCtx);
    expect(dup.status).toBe(409);
    expect((await dup.json()).error.code).toBe("ASSIGNMENT_EXISTS");

    const del = await assignmentsDELETE(
      new NextRequest("http://localhost:4000/api/admin-assignments", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ indexNo: "22CIS0275", sportId: "football" }),
      }),
      emptyCtx
    );
    expect(del.status).toBe(200);
    expect(dbStore.get("adminAssignments/22CIS0275_football")?.status).toBe("revoked");
    expect(mockRevokeRefreshTokens).toHaveBeenCalledWith("stu-1");

    const reactivate = await assignmentsPOST(req(), emptyCtx);
    expect(reactivate.status).toBe(200);
    expect(dbStore.get("adminAssignments/22CIS0275_football")?.status).toBe("active");
  });

  it("POST /api/admin-assignments rejects suspended students with 403", async () => {
    const res = await assignmentsPOST(
      new NextRequest("http://localhost:4000/api/admin-assignments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ indexNo: "22CIS0099", sportId: "football" }),
      }),
      emptyCtx
    );
    expect(res.status).toBe(403);
  });

  it("POST /api/admin-assignments rejects assigning a student not registered for the sport (400)", async () => {
    const res = await assignmentsPOST(
      new NextRequest("http://localhost:4000/api/admin-assignments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ indexNo: "22CIS0275", sportId: "badminton" }),
      }),
      emptyCtx
    );
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("NOT_REGISTERED_FOR_SPORT");
    expect(dbStore.has("adminAssignments/22CIS0275_badminton")).toBe(false);
    expect(mockSyncSportIds).not.toHaveBeenCalled();
  });

  it("POST /api/admin-assignments rejects cancelled and waitlisted registrations (400)", async () => {
    for (const status of ["cancelled", "waitlisted"] as const) {
      dbStore.set("registrations/22CIS0275_badminton", {
        indexNo: "22CIS0275",
        sportId: "badminton",
        studentUid: "stu-1",
        status,
      });

      const res = await assignmentsPOST(
        new NextRequest("http://localhost:4000/api/admin-assignments", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ indexNo: "22CIS0275", sportId: "badminton" }),
        }),
        emptyCtx
      );
      expect(res.status).toBe(400);
      expect((await res.json()).error.code).toBe("NOT_REGISTERED_FOR_SPORT");
      expect(dbStore.has("adminAssignments/22CIS0275_badminton")).toBe(false);
      expect(mockSyncSportIds).not.toHaveBeenCalled();
    }
  });

  it("allows same-sport Sport Admin to promote an active player and logs real actorName", async () => {
    dbStore.set("students/22CIS0300", {
      uid: "admin-stu-1",
      fullName: "Nimal Captain",
      status: "active",
    });
    dbStore.set("registrations/22CIS0275_badminton", {
      indexNo: "22CIS0275",
      sportId: "badminton",
      studentUid: "stu-1",
      status: "active",
    });

    mockRequireUser.mockResolvedValueOnce({
      uid: "admin-stu-1",
      role: "student",
      indexNo: "22CIS0300",
      sportIds: ["badminton"],
    });
    mockRequireAdminOf.mockResolvedValueOnce({
      uid: "admin-stu-1",
      role: "student",
      indexNo: "22CIS0300",
      sportIds: ["badminton"],
    });

    const res = await assignmentsPOST(
      new NextRequest("http://localhost:4000/api/admin-assignments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ indexNo: "22CIS0275", sportId: "badminton" }),
      }),
      emptyCtx
    );

    expect(res.status).toBe(200);
    expect(mockRateLimit).toHaveBeenCalledWith(
      "admin-assign:admin-stu-1",
      expect.objectContaining({ limit: 10, windowSec: 3600 })
    );
    expect(dbStore.get("adminAssignments/22CIS0275_badminton")?.assignedBy).toBe("admin-stu-1");
    const logEntry = [...dbStore.entries()].find(([k]) => k.startsWith("activityLog/"))?.[1];
    expect(logEntry?.actorUid).toBe("admin-stu-1");
    expect(logEntry?.actorName).toBe("Nimal Captain");
  });

  it("blocks cross-sport admin and regular student from POST /api/admin-assignments (403)", async () => {
    const { Errors } = await import("@/lib/api/errors");
    mockRequireAdminOf.mockRejectedValueOnce(Errors.forbidden());

    const res = await assignmentsPOST(
      new NextRequest("http://localhost:4000/api/admin-assignments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ indexNo: "22CIS0275", sportId: "football" }),
      }),
      emptyCtx
    );
    expect(res.status).toBe(403);
    expect(dbStore.has("adminAssignments/22CIS0275_football")).toBe(false);
  });

  it("blocks Sport Admin from revoking via DELETE /api/admin-assignments (403)", async () => {
    const { Errors } = await import("@/lib/api/errors");
    mockRequireSuperAdmin.mockRejectedValueOnce(Errors.forbidden());

    const res = await assignmentsDELETE(
      new NextRequest("http://localhost:4000/api/admin-assignments", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ indexNo: "22CIS0275", sportId: "football" }),
      }),
      emptyCtx
    );
    expect(res.status).toBe(403);
  });

  it("revokeAllForSport revokes all active assignments for the target sport only", async () => {
    dbStore.set("adminAssignments/22CIS0001_football", {
      indexNo: "22CIS0001",
      sportId: "football",
      status: "active",
    });
    dbStore.set("adminAssignments/22CIS0002_badminton", {
      indexNo: "22CIS0002",
      sportId: "badminton",
      status: "active",
    });

    const affected = await revokeAllForSport("football");
    expect(affected).toEqual(["22CIS0001"]);
    expect(dbStore.get("adminAssignments/22CIS0001_football")?.status).toBe("revoked");
    expect(dbStore.get("adminAssignments/22CIS0002_badminton")?.status).toBe("active");
  });

  it("GET /api/events filters active sports, sorts upcoming/past, caches, and strips internal keys", async () => {
    const now = Date.now();
    dbStore.set("sports/football/events/up-late", {
      sportId: "football",
      sportName: "Football",
      title: "Later Match",
      type: "Match",
      date: Timestamp.fromMillis(now + 200_000),
      time: "16:00",
      location: "Ground",
      description: "Late",
      status: "Scheduled",
      isPosted: true,
      createdBy: "adm-1",
    });
    dbStore.set("sports/badminton/events/up-soon", {
      sportId: "badminton",
      sportName: "Badminton",
      title: "Soon Match",
      type: "Match",
      date: Timestamp.fromMillis(now + 100_000),
      time: "14:00",
      location: "Court",
      description: "Soon",
      status: "Scheduled",
      isPosted: true,
      createdBy: "adm-2",
    });
    dbStore.set("sports/chess/events/up-inactive", {
      sportId: "chess",
      sportName: "Chess",
      title: "Hidden",
      type: "Match",
      date: Timestamp.fromMillis(now + 50_000),
      time: "10:00",
      location: "Hall",
      description: "Inactive sport",
      status: "Scheduled",
      isPosted: true,
      createdBy: "adm-3",
    });
    dbStore.set("sports/football/events/past-1", {
      sportId: "football",
      sportName: "Football",
      title: "Past Match",
      type: "Match",
      date: Timestamp.fromMillis(now - 100_000),
      time: "15:00",
      location: "Ground",
      description: "Done",
      status: "Completed",
      isPosted: true,
      createdBy: "adm-1",
    });

    const upRes = await eventsGET(
      new NextRequest("http://localhost:4000/api/events?scope=upcoming&limit=6"),
      emptyCtx
    );
    expect(upRes.status).toBe(200);
    expect(upRes.headers.get("Cache-Control")).toContain("s-maxage=120");
    const upJson = await upRes.json();
    expect(findForbiddenKeys(upJson.data)).toEqual([]);
    expect(upJson.data.map((e: { id: string }) => e.id)).toEqual(["up-soon", "up-late"]);

    const pastRes = await eventsGET(
      new NextRequest("http://localhost:4000/api/events?scope=past"),
      emptyCtx
    );
    const pastJson = await pastRes.json();
    expect(pastJson.data.map((e: { id: string }) => e.id)).toEqual(["past-1"]);

    const fbRes = await eventsGET(
      new NextRequest("http://localhost:4000/api/events?scope=upcoming&sportId=football"),
      emptyCtx
    );
    expect((await fbRes.json()).data.map((e: { id: string }) => e.id)).toEqual(["up-late"]);

    const inactiveRes = await eventsGET(
      new NextRequest("http://localhost:4000/api/events?sportId=chess"),
      emptyCtx
    );
    expect((await inactiveRes.json()).data).toEqual([]);
  });
});
