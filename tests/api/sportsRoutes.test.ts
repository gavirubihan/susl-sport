import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Timestamp } from "firebase-admin/firestore";

const dbStore = new Map<string, Record<string, unknown>>();
const mockSyncSportIds = vi.fn(async (..._args: unknown[]) => []);
const mockRequireSuperAdmin = vi.fn(async (..._args: unknown[]) => ({
  uid: "sa-1",
  role: "superAdmin" as const,
  sportIds: [],
}));

vi.mock("@/lib/server/claims", () => ({
  syncSportIds: (...args: unknown[]) => mockSyncSportIds(...args),
}));

vi.mock("@/lib/server/auth", () => ({
  requireSuperAdmin: (...args: unknown[]) => mockRequireSuperAdmin(...args),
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

  const builder = {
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
  return builder;
}

vi.mock("@/lib/server/firebaseAdmin", () => ({
  adminDb: {
    doc: (path: string) => makeDocRef(path),
    collection: (name: string) => ({
      ...queryCollection(name),
      add: async (data: Record<string, unknown>) => {
        const id = `auto-${dbStore.size + 1}`;
        dbStore.set(`${name}/${id}`, { ...data });
        return { id };
      },
    }),
    batch: () => {
      const ops: Array<() => void> = [];
      return {
        update: (ref: { path: string }, patch: Record<string, unknown>) => {
          ops.push(() => {
            const existing = dbStore.get(ref.path) ?? {};
            dbStore.set(ref.path, { ...existing, ...patch });
          });
        },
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
  },
}));

import { GET as listSportsGET } from "@/app/api/sports/route";
import { DELETE as deleteSportDELETE, GET as sportDetailGET } from "@/app/api/sports/[sportId]/route";
import { deleteSportCascade, getActiveSport, listActiveSportIds } from "@/lib/server/sports";

const FORBIDDEN_PUBLIC_KEYS = new Set([
  "indexNo",
  "studentId",
  "linkedIndexNo",
  "addedBy",
  "contactNumber",
  "phone",
  "universityEmail",
  "faculty",
  "batch",
]);

function findForbiddenKeys(value: unknown, path = "$"): string[] {
  if (!value || typeof value !== "object") return [];
  if (Array.isArray(value)) {
    return value.flatMap((item, idx) => findForbiddenKeys(item, `${path}[${idx}]`));
  }
  const found: string[] = [];
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_PUBLIC_KEYS.has(k)) {
      found.push(`${path}.${k}`);
    }
    found.push(...findForbiddenKeys(v, `${path}.${k}`));
  }
  return found;
}

describe("Sports API routes & server helpers", () => {
  beforeEach(() => {
    dbStore.clear();
    mockSyncSportIds.mockClear();
    mockRequireSuperAdmin.mockClear();

    dbStore.set("sports/football", {
      name: "Football",
      slug: "football",
      description: "Varsity football club.",
      participationType: "Team Sports",
      venueType: "Outdoor",
      status: "active",
      coverImageUrl: "https://example.com/fb.webp",
      coverImagePublicId: "",
      logoUrl: "https://example.com/fb-logo.webp",
      logoPublicId: "",
      coachName: "Coach A",
      contactEmail: "football@sab.ac.lk",
      contactPhone: "0452280000",
    });
    dbStore.set("sports/badminton", {
      name: "Badminton",
      slug: "badminton",
      description: "Indoor badminton club.",
      participationType: "Individual",
      venueType: "Indoor",
      status: "active",
      coverImageUrl: "",
      coverImagePublicId: "",
      coachName: "Coach B",
      contactEmail: "",
      contactPhone: "",
    });
    dbStore.set("sports/chess", {
      name: "Chess",
      slug: "chess",
      description: "Inactive archived sport.",
      participationType: "Individual",
      venueType: "Indoor",
      status: "inactive",
    });

    dbStore.set("registrations/22CIS0001_football", { sportId: "football", status: "active" });
    dbStore.set("registrations/22CIS0002_football", { sportId: "football", status: "active" });
    dbStore.set("registrations/22CIS0003_football", { sportId: "football", status: "cancelled" });
    dbStore.set("registrations/22CIS0001_badminton", { sportId: "badminton", status: "active" });

    dbStore.set("sports/football/rosters/male", {
      id: "male",
      name: "Men's Team",
      gender: "Male",
      description: null,
      displayOrder: 1,
      status: "active",
      createdBy: "sa-1",
    });
    dbStore.set("sports/football/rosters/female", {
      id: "female",
      name: "Women's Team",
      gender: "Female",
      description: null,
      displayOrder: 2,
      status: "active",
      createdBy: "sa-1",
    });
    dbStore.set("sports/football/rosters/hidden", {
      id: "hidden",
      name: "Hidden Squad",
      gender: "Mixed",
      description: null,
      displayOrder: 3,
      status: "inactive",
      createdBy: "sa-1",
    });
    dbStore.set("sports/football/team/m1", {
      rosterId: "male",
      fullName: "Kasun Perera",
      position: "Midfielder",
      role: "Captain",
      status: "active",
      publicContactEmail: "captain@sab.ac.lk",
      linkedIndexNo: "22CIS0275",
      addedBy: "sa-1",
      faculty: "Computing",
      batch: "3rd Year",
    });
    dbStore.set("sports/football/team/m2", {
      fullName: "Inactive Player",
      position: "Forward",
      role: "Member",
      status: "inactive",
    });
    dbStore.set("sports/football/teamPrivate/m1", {
      contactNumber: "0779999999",
    });
    dbStore.set("sports/football/practiceSessions/s1", {
      day: "Wednesday",
      startTime: "16:00",
      endTime: "18:00",
      startMinutes: 960,
      sessionType: "Training",
      location: "Main Ground",
    });
    dbStore.set("sports/football/practiceSessions/s2", {
      day: "Monday",
      startTime: "17:00",
      endTime: "19:00",
      startMinutes: 1020,
      sessionType: "Training",
      location: "Main Ground",
    });
    dbStore.set("sports/football/practiceSessions/s3", {
      day: "Monday",
      startTime: "07:00",
      endTime: "08:30",
      startMinutes: 420,
      sessionType: "Strength & Conditioning",
      location: "Gym",
    });
    dbStore.set("sports/football/events/e1", {
      sportId: "football",
      sportName: "Football",
      title: "Future Match",
      type: "Match",
      date: Timestamp.fromMillis(Date.now() + 86_400_000),
      time: "16:00",
      location: "Ground",
      description: "League match",
      status: "Scheduled",
      isPosted: true,
    });
    dbStore.set("sports/football/events/e2", {
      sportId: "football",
      sportName: "Football",
      title: "Past Match",
      type: "Match",
      date: Timestamp.fromMillis(Date.now() - 86_400_000),
      time: "15:00",
      location: "Ground",
      description: "Friendly",
      status: "Completed",
      isPosted: true,
    });
  });

  it("getActiveSport and listActiveSportIds return active sports only", async () => {
    expect(await listActiveSportIds()).toEqual(["badminton", "football"]);
    await expect(getActiveSport("football")).resolves.toMatchObject({ id: "football" });
    await expect(getActiveSport("chess")).rejects.toMatchObject({ status: 404, code: "NOT_FOUND" });
  });

  it("GET /api/sports filters, counts active registrations, sorts by popularity, and caches", async () => {
    const res = await listSportsGET(
      new NextRequest("http://localhost:4000/api/sports?sort=popularity"),
      { params: Promise.resolve({}) }
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("s-maxage=300");
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(json.data.map((s: { slug: string }) => s.slug)).toEqual(["football", "badminton"]);
    expect(json.data[0].memberCount).toBe(2);
    expect(json.data[0].logoUrl).toBe("https://example.com/fb-logo.webp");
    expect("logoPublicId" in json.data[0]).toBe(false);
    expect(json.data[1].memberCount).toBe(1);
    expect(json.data[1].logoUrl).toBe("");
    expect(findForbiddenKeys(json.data)).toEqual([]);
  });

  it("GET /api/sports/[sportId] returns allowlisted bundle sorted cleanly with zero forbidden keys", async () => {
    const res = await sportDetailGET(
      new NextRequest("http://localhost:4000/api/sports/football"),
      { params: Promise.resolve({ sportId: "football" }) }
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(findForbiddenKeys(json.data)).toEqual([]);
    expect(json.data.sport.logoUrl).toBe("https://example.com/fb-logo.webp");
    expect("logoPublicId" in json.data.sport).toBe(false);

    expect(json.data.rosters.map((r: { id: string }) => r.id)).toEqual(["male", "female"]);
    expect("createdBy" in json.data.rosters[0]).toBe(false);
    expect(json.data.team).toHaveLength(1);
    expect(json.data.team[0].rosterId).toBe("male");
    expect(json.data.team[0].publicContactEmail).toBe("captain@sab.ac.lk");
    expect(json.data.practiceSessions.map((s: { id: string }) => s.id)).toEqual(["s3", "s2", "s1"]);
    expect(json.data.events.upcoming.map((e: { id: string }) => e.id)).toEqual(["e1"]);
    expect(json.data.events.past.map((e: { id: string }) => e.id)).toEqual(["e2"]);

    const missingRes = await sportDetailGET(
      new NextRequest("http://localhost:4000/api/sports/chess"),
      { params: Promise.resolve({ sportId: "chess" }) }
    );
    expect(missingRes.status).toBe(404);
  });

  it("DELETE /api/sports/[sportId] rejects wrong confirmName and cascades everything on match", async () => {
    dbStore.set("adminAssignments/22CIS0275_football", {
      indexNo: "22CIS0275",
      sportId: "football",
      status: "active",
    });
    dbStore.set("team_history/football_2024-2025", {
      sportId: "football",
      year: "2024/2025",
    });

    const badReq = new NextRequest("http://localhost:4000/api/sports/football", {
      method: "DELETE",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ confirmName: "Wrong Name" }),
    });
    const badRes = await deleteSportDELETE(badReq, {
      params: Promise.resolve({ sportId: "football" }),
    });
    expect(badRes.status).toBe(400);

    const okReq = new NextRequest("http://localhost:4000/api/sports/football", {
      method: "DELETE",
      headers: {
        "content-type": "application/json",
        "x-vercel-forwarded-for": "203.0.113.42",
      },
      body: JSON.stringify({ confirmName: "Football" }),
    });
    const okRes = await deleteSportDELETE(okReq, {
      params: Promise.resolve({ sportId: "football" }),
    });
    expect(okRes.status).toBe(200);
    const okJson = await okRes.json();
    expect(okJson.ok).toBe(true);
    expect(okJson.data.deleted).toBe(true);
    expect(okJson.data.counts.assignmentsRevoked).toBe(1);
    expect(okJson.data.counts.registrationsDeleted).toBe(3);
    expect(okJson.data.counts.historyDeleted).toBe(1);
    expect(okJson.data.counts.subcollectionDocsDeleted).toBe(11);
    expect(mockSyncSportIds).toHaveBeenCalledWith("22CIS0275");
    expect(dbStore.has("sports/football")).toBe(false);
    expect(dbStore.get("adminAssignments/22CIS0275_football")?.status).toBe("revoked");
    const logEntries = [...dbStore.entries()].filter(([k]) => k.startsWith("activityLog/"));
    expect(logEntries).toHaveLength(1);
    expect(logEntries[0][1].ipAddress).toBe("203.0.113.42");
  });

  it("deleteSportCascade stops early and returns remaining steps when budget is exhausted", async () => {
    const res = await deleteSportCascade(
      "football",
      "Football",
      { uid: "sa-1", role: "superAdmin", sportIds: [] },
      { budgetMs: -1 }
    );
    expect(res.deleted).toBe(false);
    if (!res.deleted) {
      expect(res.remaining).toContain("assignments");
      expect(res.remaining).not.toContain("archive");
    }
    expect(dbStore.get("sports/football")?.status).toBe("inactive");
  });

  it("deleteSportCascade deletes both cover and logo media assets when present", async () => {
    dbStore.set("sports/football", {
      ...dbStore.get("sports/football"),
      coverImagePublicId: "sports/football/cover/banner",
      logoPublicId: "sports/football/logo/emblem",
    });

    const deletedIds: string[] = [];
    const res = await deleteSportCascade(
      "football",
      "Football",
      { uid: "sa-1", role: "superAdmin", sportIds: [] },
      {
        deleteCloudinaryAsset: async (publicId) => {
          deletedIds.push(publicId);
          return true;
        },
      }
    );

    expect(res.deleted).toBe(true);
    expect(res.counts.cloudinaryDeleted).toBe(true);
    expect(deletedIds).toEqual(["sports/football/cover/banner", "sports/football/logo/emblem"]);
  });
});
