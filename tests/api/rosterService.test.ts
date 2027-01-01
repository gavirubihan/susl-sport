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
      if (typeof _dbOrCol === "object" && _dbOrCol !== null && "path" in _dbOrCol && segments.length === 0) {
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
import { addMember } from "@/lib/services/roster";

function makeInput(overrides: Partial<RosterMemberInput> = {}): RosterMemberInput {
  return {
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

describe("lib/services/roster addMember", () => {
  beforeEach(() => {
    dbStore.clear();
    autoIdCounter = 0;
  });

  it("allows adding a member when registration gender matches input gender", async () => {
    dbStore.set("registrations/22CIS0275_football", {
      indexNo: "22CIS0275",
      sportId: "football",
      status: "active",
      gender: "Male",
    });

    const member = await addMember(
      "football",
      makeInput({
        role: "Captain",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
      })
    );

    expect(member.gender).toBe("Male");
    expect(member.linkedIndexNo).toBe("22CIS0275");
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
          fullName: "Nethmi Silva",
          position: "Forward",
          gender: "Male",
          linkedIndexNo: "23CIS0142",
        })
      )
    ).rejects.toThrow("Selected student is registered as Female and cannot be added to the Male team.");
  });

  it("allows adding a member when registration gender is missing or null", async () => {
    dbStore.set("registrations/22CIS0999_football", {
      indexNo: "22CIS0999",
      sportId: "football",
      status: "active",
      gender: null,
    });

    const member = await addMember(
      "football",
      makeInput({
        fullName: "Legacy Student",
        position: "Defender",
        gender: "Female",
        linkedIndexNo: "22CIS0999",
      })
    );

    expect(member.gender).toBe("Female");
  });

  it("keeps existing active registration and duplicate checks", async () => {
    await expect(
      addMember(
        "football",
        makeInput({
          fullName: "Unregistered Student",
          position: "Keeper",
          gender: "Male",
          linkedIndexNo: "22CIS0001",
        })
      )
    ).rejects.toThrow(
      "Only students with an active registration for this sport can be added to the team roster."
    );

    dbStore.set("registrations/22CIS0275_football", {
      indexNo: "22CIS0275",
      sportId: "football",
      status: "active",
      gender: "Male",
    });
    dbStore.set("sports/football/team/existing-1", {
      fullName: "Kasun Perera",
      linkedIndexNo: "22CIS0275",
      gender: "Male",
    });

    await expect(
      addMember(
        "football",
        makeInput({
          gender: "Male",
          linkedIndexNo: "22CIS0275",
        })
      )
    ).rejects.toThrow("This student is already on the team roster.");
  });
});
