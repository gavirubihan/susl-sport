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
  getDocs: async (q: { path: string; constraints?: Array<{ field?: string; val?: unknown }> }) => {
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
  });

  it("includes gender in new season snapshots and preserves null for legacy members", async () => {
    dbStore.set("sports/football/team/m1", {
      fullName: "Kasun Perera",
      position: "Midfielder",
      role: "Captain",
      status: "active",
      gender: "Male",
      linkedIndexNo: "22CIS0275",
    });
    dbStore.set("sports/football/team/m2", {
      fullName: "Nethmi Silva",
      position: "Forward",
      role: "Captain",
      status: "active",
      gender: "Female",
      linkedIndexNo: "23CIS0142",
    });
    dbStore.set("sports/football/team/m3", {
      fullName: "Legacy Player",
      position: "Defender",
      role: "Member",
      status: "active",
      linkedIndexNo: "21CIS0001",
    });

    const saved = await saveSeasonSnapshot("football", "2025/2026");
    expect(saved.members).toHaveLength(3);
    expect(saved.members.map((m) => ({ name: m.name, gender: m.gender }))).toEqual([
      { name: "Kasun Perera", gender: "Male" },
      { name: "Nethmi Silva", gender: "Female" },
      { name: "Legacy Player", gender: null },
    ]);
  });
});
