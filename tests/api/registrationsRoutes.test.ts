import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Timestamp } from "firebase-admin/firestore";
import { Errors } from "@/lib/api/errors";

const dbStore = new Map<string, Record<string, unknown>>();
let txChain: Promise<unknown> = Promise.resolve();

const mockRequireUser = vi.fn(async (..._args: unknown[]) => ({
  uid: "stu-1",
  role: "student" as const,
  indexNo: "22CIS0275",
  sportIds: [],
}));

const mockGetActiveSport = vi.fn(async (sportId: string) => {
  const sport = dbStore.get(`sports/${sportId}`);
  if (!sport || sport.status !== "active") {
    throw Errors.notFound("Sport");
  }
  return { id: sportId, data: sport };
});

vi.mock("@/lib/server/auth", () => ({
  requireUser: (...args: unknown[]) => mockRequireUser(...args),
}));

vi.mock("@/lib/server/sports", () => ({
  getActiveSport: (sportId: string) => mockGetActiveSport(sportId),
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
    update: async (patch: Record<string, unknown>) => {
      const existing = dbStore.get(path) ?? {};
      dbStore.set(path, { ...existing, ...patch });
    },
    delete: async () => {
      dbStore.delete(path);
    },
  };
}

function queryCollection(prefix: string, filters: Array<[string, unknown]> = []) {
  const getDocs = () =>
    [...dbStore.entries()]
      .filter(([path, data]) => {
        const rest = path.slice(prefix.length + 1);
        if (!path.startsWith(`${prefix}/`) || rest.includes("/")) return false;
        return filters.every(([field, val]) => data[field] === val);
      })
      .map(([path, data]) => ({
        id: path.split("/").pop()!,
        ref: makeDocRef(path),
        data: () => data,
        get: (field: string) => data[field],
      }));

  return {
    where: (field: string, _op: string, val: unknown) =>
      queryCollection(prefix, [...filters, [field, val]]),
    limit: (n: number) => ({
      get: async () => {
        const docs = getDocs().slice(0, n);
        return { docs, empty: docs.length === 0 };
      },
    }),
    count: () => ({
      get: async () => ({
        data: () => ({ count: getDocs().length }),
      }),
    }),
    get: async () => {
      const docs = getDocs();
      return { docs, empty: docs.length === 0 };
    },
  };
}

vi.mock("@/lib/server/firebaseAdmin", () => ({
  adminDb: {
    doc: (path: string) => makeDocRef(path),
    collection: (name: string) => queryCollection(name),
    batch: () => {
      const ops: Array<() => void> = [];
      return {
        delete: (ref: { path: string }) => {
          ops.push(() => {
            dbStore.delete(ref.path);
          });
        },
        commit: async () => {
          for (const op of ops) op();
        },
      };
    },
    runTransaction: async <T>(fn: (tx: unknown) => Promise<T>): Promise<T> => {
      // Serialize concurrent transactions just like Firestore optimistic locking.
      const run = txChain.then(async () => {
        const stagedSets: Array<[string, Record<string, unknown>]> = [];
        const tx = {
          get: async (ref: { path: string }) => {
            const data = dbStore.get(ref.path);
            return {
              exists: data !== undefined,
              id: ref.path.split("/").pop()!,
              get: (f: string) => data?.[f],
              data: () => data,
            };
          },
          set: (ref: { path: string }, data: Record<string, unknown>) => {
            stagedSets.push([ref.path, { ...data }]);
          },
        };
        const out = await fn(tx);
        for (const [path, data] of stagedSets) {
          dbStore.set(path, data);
        }
        return out;
      });
      txChain = run.catch(() => {});
      return run;
    },
  },
}));

import { GET, PATCH, POST } from "@/app/api/registrations/route";
import { countActiveBySport, deleteRegistrationsBySport } from "@/lib/server/registrations";

const emptyCtx = { params: Promise.resolve({}) };

function makeReq(method: string, body?: unknown) {
  return new NextRequest("http://localhost:4000/api/registrations", {
    method,
    headers: body !== undefined ? { "content-type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}

describe("/api/registrations & server helpers", () => {
  beforeEach(() => {
    dbStore.clear();
    txChain = Promise.resolve();
    mockRequireUser.mockClear();
    mockGetActiveSport.mockClear();

    dbStore.set("sports/football", { name: "Football", status: "active" });
    dbStore.set("sports/badminton", { name: "Badminton", status: "active" });
    dbStore.set("sports/chess", { name: "Chess", status: "inactive" });
    dbStore.set("students/22CIS0275", {
      uid: "stu-1",
      status: "active",
      fullName: "Kasun Perera",
      faculty: "Faculty of Computing",
      gender: "Male",
      universityEmail: "22cis0275@ms.sab.ac.lk",
      phone: "771234567",
    });
  });

  it("POST creates composite-ID registration with denormalized student snapshot", async () => {
    const res = await POST(makeReq("POST", { sportId: "football" }), emptyCtx);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({
      ok: true,
      data: { regId: "22CIS0275_football", status: "active" },
    });

    const saved = dbStore.get("registrations/22CIS0275_football");
    expect(saved).toMatchObject({
      indexNo: "22CIS0275",
      sportId: "football",
      studentUid: "stu-1",
      status: "active",
      fullName: "Kasun Perera",
      faculty: "Faculty of Computing",
      gender: "Male",
      universityEmail: "22cis0275@ms.sab.ac.lk",
      phone: "771234567",
      cancelledAt: null,
    });
  });

  it("snapshots gender as null when student gender is missing or invalid", async () => {
    dbStore.set("students/22CIS0275", {
      uid: "stu-1",
      status: "active",
      fullName: "Kasun Perera",
      faculty: "Faculty of Computing",
      gender: "Other",
      universityEmail: "22cis0275@ms.sab.ac.lk",
      phone: "771234567",
    });

    const res1 = await POST(makeReq("POST", { sportId: "football" }), emptyCtx);
    expect(res1.status).toBe(201);
    expect(dbStore.get("registrations/22CIS0275_football")?.gender).toBeNull();

    dbStore.set("students/22CIS0275", {
      uid: "stu-1",
      status: "active",
      fullName: "Kasun Perera",
      faculty: "Faculty of Computing",
      universityEmail: "22cis0275@ms.sab.ac.lk",
      phone: "771234567",
    });

    const res2 = await POST(makeReq("POST", { sportId: "badminton" }), emptyCtx);
    expect(res2.status).toBe(201);
    expect(dbStore.get("registrations/22CIS0275_badminton")?.gender).toBeNull();
  });

  it("two parallel POST requests produce exactly one 201 and one 409 ALREADY_REGISTERED", async () => {
    const [r1, r2] = await Promise.all([
      POST(makeReq("POST", { sportId: "football" }), emptyCtx),
      POST(makeReq("POST", { sportId: "football" }), emptyCtx),
    ]);
    const statuses = [r1.status, r2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const conflictRes = r1.status === 409 ? r1 : r2;
    expect((await conflictRes.json()).error.code).toBe("ALREADY_REGISTERED");
  });

  it("rejects inactive/missing sport with 404 and suspended student with 403", async () => {
    const inactive = await POST(makeReq("POST", { sportId: "chess" }), emptyCtx);
    expect(inactive.status).toBe(404);

    dbStore.set("students/22CIS0275", {
      uid: "stu-1",
      status: "suspended",
    });
    const suspended = await POST(makeReq("POST", { sportId: "football" }), emptyCtx);
    expect(suspended.status).toBe(403);
  });

  it("PATCH cancels idempotently and subsequent POST reactivates the cancelled doc", async () => {
    await POST(makeReq("POST", { sportId: "football" }), emptyCtx);

    const c1 = await PATCH(makeReq("PATCH", { sportId: "football", action: "cancel" }), emptyCtx);
    expect(c1.status).toBe(200);
    expect(dbStore.get("registrations/22CIS0275_football")?.status).toBe("cancelled");

    const c2 = await PATCH(makeReq("PATCH", { sportId: "football", action: "cancel" }), emptyCtx);
    expect(c2.status).toBe(200);

    const reactivate = await POST(makeReq("POST", { sportId: "football" }), emptyCtx);
    expect(reactivate.status).toBe(201);
    expect(dbStore.get("registrations/22CIS0275_football")?.status).toBe("active");
    expect(dbStore.get("registrations/22CIS0275_football")?.cancelledAt).toBeNull();
  });

  it("GET returns caller's registrations joined with sportName, sorted newest first", async () => {
    dbStore.set("registrations/22CIS0275_football", {
      indexNo: "22CIS0275",
      sportId: "football",
      studentUid: "stu-1",
      status: "active",
      registeredAt: Timestamp.fromMillis(1_000_000),
      cancelledAt: null,
    });
    dbStore.set("registrations/22CIS0275_badminton", {
      indexNo: "22CIS0275",
      sportId: "badminton",
      studentUid: "stu-1",
      status: "waitlisted",
      registeredAt: Timestamp.fromMillis(2_000_000),
      cancelledAt: null,
    });

    const res = await GET(makeReq("GET"), emptyCtx);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.data.map((r: { sportId: string }) => r.sportId)).toEqual([
      "badminton",
      "football",
    ]);
    expect(json.data[0].sportName).toBe("Badminton");
    expect(json.data[1].sportName).toBe("Football");
  });

  it("countActiveBySport and deleteRegistrationsBySport work accurately", async () => {
    dbStore.set("registrations/22CIS0001_football", { sportId: "football", status: "active" });
    dbStore.set("registrations/22CIS0002_football", { sportId: "football", status: "active" });
    dbStore.set("registrations/22CIS0003_football", { sportId: "football", status: "cancelled" });
    dbStore.set("registrations/22CIS0001_badminton", { sportId: "badminton", status: "active" });

    expect(await countActiveBySport(["football", "badminton"])).toEqual({
      football: 2,
      badminton: 1,
    });

    expect(await deleteRegistrationsBySport("football", 2)).toBe(3);
    expect(await countActiveBySport(["football", "badminton"])).toEqual({
      football: 0,
      badminton: 1,
    });
  });
});
