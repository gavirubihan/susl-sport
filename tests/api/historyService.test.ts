import { beforeEach, describe, expect, it, vi } from "vitest";

const dbStore = new Map<string, Record<string, unknown>>();

vi.mock("@/lib/firebase/client", () => ({
  auth: {
    currentUser: { uid: "admin-uid", displayName: "Admin User" },
  },
  db: {},
}));

vi.mock("firebase/firestore", () => ({
  collection: (_db: unknown, path: string) => ({ path }),
  doc: (_db: unknown, ...segments: string[]) => ({ path: segments.join("/") }),
  query: (col: { path: string }, ...constraints: Array<{ field?: string; val?: unknown }>) => ({
    path: col.path,
    constraints,
  }),
  where: (field: string, _op: string, val: unknown) => ({ field, val }),
  serverTimestamp: () => "SERVER_TS",
  getDoc: async (ref: { path: string }) => {
    const data = dbStore.get(ref.path);
    return {
      exists: () => data !== undefined,
      id: ref.path.split("/").pop()!,
      data: () => data,
    };
  },
  getDocs: async (q: {
    path: string;
    constraints?: Array<{ field?: string; val?: unknown }>;
  }) => {
    const filters = (q.constraints ?? []).filter((c) => c.field !== undefined);
    const docs = [...dbStore.entries()]
      .filter(([path, data]) => {
        const rest = path.slice(q.path.length + 1);
        if (!path.startsWith(`${q.path}/`) || rest.includes("/")) return false;
        return filters.every((f) => data[f.field!] === f.val);
      })
      .map(([path, data]) => ({
        id: path.split("/").pop()!,
        data: () => data,
      }));
    return { docs, empty: docs.length === 0 };
  },
  setDoc: async (ref: { path: string }, data: Record<string, unknown>) => {
    dbStore.set(ref.path, { ...data });
  },
}));

import { saveSeasonSnapshot } from "@/lib/services/history";

describe("lib/services/history saveSeasonSnapshot", () => {
  beforeEach(() => {
    dbStore.clear();
    dbStore.set("sports/football", { name: "Football", status: "active" });
    dbStore.set("sports/football/rosters/male", {
      id: "male",
      name: "Men's Team",
      gender: "Male",
      displayOrder: 1,
      status: "active",
    });
    dbStore.set("sports/football/rosters/female", {
      id: "female",
      name: "Women's Team",
      gender: "Female",
      displayOrder: 2,
      status: "active",
    });
  });

  it("archives each roster separately with {sportId}_{yearSlug}_{rosterId}", async () => {
    dbStore.set("sports/football/team/m1", {
      rosterId: "male",
      fullName: "Kasun Perera",
      position: "Midfielder",
      role: "Captain",
      status: "active",
      gender: "Male",
      linkedIndexNo: "22CIS0275",
    });
    dbStore.set("sports/football/team/m2", {
      rosterId: "female",
      fullName: "Nethmi Silva",
      position: "Forward",
      role: "Captain",
      status: "active",
      gender: "Female",
      linkedIndexNo: "23CIS0142",
    });

    const savedMale = await saveSeasonSnapshot("football", "2025/2026", "male");
    expect(savedMale.id).toBe("football_2025-2026_male");
    expect(savedMale.rosterId).toBe("male");
    expect(savedMale.rosterName).toBe("Men's Team");
    expect(savedMale.gender).toBe("Male");
    expect(savedMale.members.map((m) => m.name)).toEqual(["Kasun Perera"]);

    const savedFemale = await saveSeasonSnapshot("football", "2025/2026", "female");
    expect(savedFemale.id).toBe("football_2025-2026_female");
    expect(savedFemale.rosterId).toBe("female");
    expect(savedFemale.rosterName).toBe("Women's Team");
    expect(savedFemale.members.map((m) => m.name)).toEqual(["Nethmi Silva"]);

    await expect(saveSeasonSnapshot("football", "2025/2026", "male")).rejects.toThrow(
      "already been archived"
    );
  });

  it("rejects archiving an empty roster", async () => {
    await expect(saveSeasonSnapshot("football", "2026/2027", "male")).rejects.toThrow(
      "Add at least one active member to Men's Team before archiving."
    );
  });
});
