import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { Errors } from "@/lib/api/errors";

const dbStore = new Map<string, Record<string, unknown>>();

const mockGetActiveSport = vi.fn(async (sportId: string) => {
  const data = dbStore.get(`sports/${sportId}`);
  if (!data || data.status !== "active") {
    throw Errors.notFound("Sport");
  }
  return { id: sportId, data };
});

vi.mock("@/lib/server/sports", () => ({
  getActiveSport: (sportId: string) => mockGetActiveSport(sportId),
}));

function makeDocRef(path: string) {
  return { path };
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
    get: async () => {
      const docs = getDocs();
      return { docs, empty: docs.length === 0 };
    },
  };
}

vi.mock("@/lib/server/firebaseAdmin", () => ({
  adminDb: {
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
  },
}));

import { GET } from "@/app/api/team-history/route";
import { deleteHistoryBySport } from "@/lib/server/teamHistory";

const FORBIDDEN_KEYS = new Set([
  "studentId",
  "indexNo",
  "faculty",
  "batch",
  "contactNumber",
  "phone",
  "universityEmail",
  "savedBy",
  "addedBy",
]);

function findForbiddenKeys(value: unknown, path = "$"): string[] {
  if (!value || typeof value !== "object") return [];
  if (Array.isArray(value)) {
    return value.flatMap((item, i) => findForbiddenKeys(item, `${path}[${i}]`));
  }
  const found: string[] = [];
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(k)) {
      found.push(`${path}.${k}`);
    }
    found.push(...findForbiddenKeys(v, `${path}.${k}`));
  }
  return found;
}

describe("GET /api/team-history & deleteHistoryBySport", () => {
  beforeEach(() => {
    dbStore.clear();
    mockGetActiveSport.mockClear();

    dbStore.set("sports/football", { name: "Football", status: "active" });
    dbStore.set("sports/chess", { name: "Chess", status: "inactive" });
    dbStore.set("team_history/football_2023-2024", {
      id: "football_2023-2024",
      sportId: "football",
      sport: "Football",
      year: "2023/2024",
      yearSlug: "2023-2024",
      savedBy: "admin-1",
      memberCount: 1,
      members: [
        {
          id: 1,
          name: "Amal Silva",
          studentId: "21CIS0011",
          position: "Defender",
          category: "First Team",
          jerseyNumber: "5",
          faculty: "Computing",
          batch: "4th Year",
          contactNumber: "0770000000",
        },
      ],
    });
    dbStore.set("team_history/football_2024-2025", {
      id: "football_2024-2025",
      sportId: "football",
      sport: "Football",
      year: "2024/2025",
      yearSlug: "2024-2025",
      savedBy: "admin-2",
      memberCount: 1,
      members: [
        {
          id: 1,
          name: "Kasun Perera",
          studentId: "22CIS0275",
          position: "Midfielder",
          category: "Captain",
          jerseyNumber: "10",
          gender: "Male",
          faculty: "Computing",
          batch: "3rd Year",
          contactNumber: "0771234567",
        },
      ],
    });
    dbStore.set("team_history/football_2025-2026_male", {
      id: "football_2025-2026_male",
      sportId: "football",
      sport: "Football",
      year: "2025/2026",
      yearSlug: "2025-2026",
      rosterId: "male",
      rosterName: "Men's Team",
      gender: "Male",
      savedBy: "admin-3",
      memberCount: 1,
      members: [
        {
          id: 1,
          name: "Nuwan Jayasinghe",
          studentId: "22CIS0999",
          position: "Striker",
          category: "Captain",
          jerseyNumber: "9",
          gender: "Male",
        },
      ],
    });
    dbStore.set("team_history/badminton_2024-2025", {
      id: "badminton_2024-2025",
      sportId: "badminton",
      sport: "Badminton",
      year: "2024/2025",
      yearSlug: "2024-2025",
      memberCount: 0,
      members: [],
    });
  });

  it("requires sportId and returns 404 for inactive sports", async () => {
    const missing = await GET(new NextRequest("http://localhost:4000/api/team-history"), {
      params: Promise.resolve({}),
    });
    expect(missing.status).toBe(400);

    const inactive = await GET(
      new NextRequest("http://localhost:4000/api/team-history?sportId=chess"),
      { params: Promise.resolve({}) }
    );
    expect(inactive.status).toBe(404);
  });

  it("returns newest-first sanitized public records with 3600s cache and zero forbidden keys", async () => {
    const res = await GET(
      new NextRequest("http://localhost:4000/api/team-history?sportId=football"),
      { params: Promise.resolve({}) }
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toContain("s-maxage=3600");

    const json = await res.json();
    expect(json.ok).toBe(true);
    expect(findForbiddenKeys(json.data)).toEqual([]);
    expect(json.data.map((r: { id: string }) => r.id)).toEqual([
      "football_2025-2026_male",
      "football_2024-2025",
      "football_2023-2024",
    ]);
    expect(json.data[0].rosterId).toBe("male");
    expect(json.data[0].rosterName).toBe("Men's Team");
    expect(json.data[1].rosterId).toBeNull();
    expect(json.data[1].members[0].gender).toBe("Male");
    expect(json.data[2].members[0].gender).toBeNull();
  });

  it("filters by year using either YYYY/YYYY or YYYY-YYYY format and by rosterId", async () => {
    const res = await GET(
      new NextRequest("http://localhost:4000/api/team-history?sportId=football&year=2024-2025"),
      { params: Promise.resolve({}) }
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.data).toHaveLength(1);
    expect(json.data[0].id).toBe("football_2024-2025");

    const rosterRes = await GET(
      new NextRequest("http://localhost:4000/api/team-history?sportId=football&rosterId=male"),
      { params: Promise.resolve({}) }
    );
    expect(rosterRes.status).toBe(200);
    const rosterJson = await rosterRes.json();
    expect(rosterJson.data.map((r: { id: string }) => r.id)).toEqual(["football_2025-2026_male"]);
  });

  it("deleteHistoryBySport removes only the target sport's snapshots in batches", async () => {
    expect(await deleteHistoryBySport("football", 1)).toBe(3);
    expect(dbStore.has("team_history/football_2023-2024")).toBe(false);
    expect(dbStore.has("team_history/football_2024-2025")).toBe(false);
    expect(dbStore.has("team_history/badminton_2024-2025")).toBe(true);
  });
});
