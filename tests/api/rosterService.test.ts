import { beforeEach, describe, expect, it, vi } from "vitest";

const dbStore = new Map<string, Record<string, unknown>>();
let autoIdCounter = 0;

vi.mock("@/lib/firebase/client", () => ({
  auth: {
    currentUser: { uid: "admin-uid" },
  },
  db: {},
}));

vi.mock("firebase/firestore", () => {
  const makeDocRef = (path: string) => ({
    path,
    id: path.split("/").pop()!,
  });

  return {
    collection: (_db: unknown, path: string) => ({ path }),
    doc: (_dbOrCol: unknown, ...segments: string[]) => {
      if (
        typeof _dbOrCol === "object" &&
        _dbOrCol !== null &&
        "path" in _dbOrCol &&
        segments.length === 0
      ) {
        autoIdCounter += 1;
        return makeDocRef(`${(_dbOrCol as { path: string }).path}/auto-${autoIdCounter}`);
      }
      return makeDocRef(segments.join("/"));
    },
    query: (col: { path: string }, ...constraints: Array<{ field?: string; val?: unknown }>) => ({
      path: col.path,
      constraints,
    }),
    where: (field: string, _op: string, val: unknown) => ({ field, val }),
    limit: () => ({}),
    serverTimestamp: () => "SERVER_TS",
    Timestamp: {
      now: () => "NOW_TS",
      fromDate: (d: Date) => d.toISOString(),
    },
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
    updateDoc: async (ref: { path: string }, patch: Record<string, unknown>) => {
      const existing = dbStore.get(ref.path) ?? {};
      dbStore.set(ref.path, { ...existing, ...patch });
    },
    deleteDoc: async (ref: { path: string }) => {
      dbStore.delete(ref.path);
    },
    writeBatch: () => {
      const ops: Array<() => void> = [];
      return {
        set: (ref: { path: string }, data: Record<string, unknown>) => {
          ops.push(() => {
            dbStore.set(ref.path, { ...data });
          });
        },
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
  };
});

import type { RosterMemberInput } from "@/lib/contracts/roster";
import {
  addMember,
  createRoster,
  deleteRoster,
  ensureDefaultRosters,
  updateMember,
  updateRoster,
} from "@/lib/services/roster";

function makeInput(overrides: Partial<RosterMemberInput> = {}): RosterMemberInput {
  return {
    rosterId: "male",
    fullName: "Kasun Perera",
    position: "Midfielder",
    jerseyNumber: null,
    faculty: null,
    batch: null,
    role: "Member",
    status: "active",
    gender: "Male",
    bio: null,
    appearances: null,
    preferredFoot: null,
    publicContactEmail: null,
    linkedIndexNo: "22CIS0275",
    contactNumber: null,
    ...overrides,
  };
}

describe("lib/services/roster multi-roster CRUD & member checks", () => {
  beforeEach(() => {
    dbStore.clear();
    autoIdCounter = 0;

    dbStore.set("sports/football/rosters/male", {
      id: "male",
      name: "Men's Team",
      gender: "Male",
      description: null,
      displayOrder: 1,
      status: "active",
      createdBy: "admin-uid",
    });
    dbStore.set("sports/football/rosters/female", {
      id: "female",
      name: "Women's Team",
      gender: "Female",
      description: null,
      displayOrder: 2,
      status: "active",
      createdBy: "admin-uid",
    });
    dbStore.set("sports/football/rosters/mixed", {
      id: "mixed",
      name: "Mixed Squad",
      gender: "Mixed",
      description: null,
      displayOrder: 3,
      status: "active",
      createdBy: "admin-uid",
    });
  });

  it("ensures default male and female rosters on empty sport", async () => {
    const created = await ensureDefaultRosters("badminton");
    expect(created.map((r) => r.id)).toEqual(["male", "female"]);
  });

  it("supports create, update (blocking conflicting gender narrowing), and delete guards", async () => {
    const extra = await createRoster("football", {
      id: "male-b",
      name: "Men's Team B",
      gender: "Male",
      description: "Development squad",
      displayOrder: 4,
      status: "active",
    });
    expect(extra.id).toBe("male-b");

    dbStore.set("sports/football/team/m-mix", {
      rosterId: "mixed",
      fullName: "Nethmi Silva",
      gender: "Female",
      status: "active",
      linkedIndexNo: "23CIS0142",
    });

    await expect(updateRoster("football", "mixed", { gender: "Male" })).rejects.toThrow(
      "Cannot change roster eligibility to Male"
    );
    await expect(deleteRoster("football", "mixed")).rejects.toThrow(
      "Cannot delete this roster while active team members are assigned to it."
    );

    await deleteRoster("football", "male-b");
    expect(dbStore.has("sports/football/rosters/male-b")).toBe(false);
  });

  it("allows adding a member to a compatible or Mixed roster and rejects mismatches", async () => {
    dbStore.set("registrations/22CIS0275_football", {
      indexNo: "22CIS0275",
      sportId: "football",
      status: "active",
      gender: "Male",
    });
    dbStore.set("registrations/23CIS0142_football", {
      indexNo: "23CIS0142",
      sportId: "football",
      status: "active",
      gender: "Female",
    });

    const m1 = await addMember("football", makeInput({ rosterId: "male", role: "Captain" }));
    expect(m1.rosterId).toBe("male");

    // Same student allowed in a DIFFERENT roster (Mixed)
    const mMix = await addMember("football", makeInput({ rosterId: "mixed", role: "Member" }));
    expect(mMix.rosterId).toBe("mixed");

    // Duplicate in SAME roster rejected
    await expect(addMember("football", makeInput({ rosterId: "male" }))).rejects.toThrow(
      "This student is already in Men's Team."
    );

    // Female student rejected from Male roster, allowed in Mixed
    await expect(
      addMember(
        "football",
        makeInput({
          rosterId: "male",
          fullName: "Nethmi Silva",
          gender: "Female",
          linkedIndexNo: "23CIS0142",
        })
      )
    ).rejects.toThrow("Selected student (Female) cannot be added to Men's Team (Male).");

    const fMix = await addMember(
      "football",
      makeInput({
        rosterId: "mixed",
        fullName: "Nethmi Silva",
        gender: "Female",
        linkedIndexNo: "23CIS0142",
      })
    );
    expect(fMix.rosterId).toBe("mixed");
  });

  it("rejects adding a member when registration gender conflicts with member gender", async () => {
    dbStore.set("registrations/23CIS0142_football", {
      indexNo: "23CIS0142",
      sportId: "football",
      status: "active",
      gender: "Female",
    });

    await expect(
      addMember(
        "football",
        makeInput({
          rosterId: "male",
          fullName: "Nethmi Silva",
          position: "Forward",
          gender: "Male",
          linkedIndexNo: "23CIS0142",
        })
      )
    ).rejects.toThrow(
      "Selected student is registered as Female and cannot be added to the Male roster."
    );
  });

  it("supports moving a member between compatible rosters and blocks incompatible moves", async () => {
    dbStore.set("sports/football/team/m1", {
      rosterId: "male",
      fullName: "Kasun Perera",
      position: "Midfielder",
      role: "Member",
      status: "active",
      gender: "Male",
      linkedIndexNo: "22CIS0275",
    });

    const moved = await updateMember("football", "m1", { rosterId: "mixed" });
    expect(moved.rosterId).toBe("mixed");

    await expect(updateMember("football", "m1", { rosterId: "female" })).rejects.toThrow(
      "This member (Male) cannot be moved to Women's Team (Female)."
    );
  });
});
