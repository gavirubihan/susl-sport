import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import {
  cleanupTestEnv,
  clearFirestore,
  initTestEnv,
  studentDb,
  superAdminDb,
  unauthedDb,
} from "./_setup";

describe("Firestore rules: team_history", () => {
  let env: RulesTestEnvironment;
  const docId = "football_2024-2025";

  beforeAll(async () => {
    env = await initTestEnv();
  });

  afterAll(async () => {
    await cleanupTestEnv();
  });

  beforeEach(async () => {
    await clearFirestore(env);
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "superAdmins", "sa-1"), { status: "active" });
      await setDoc(doc(db, "adminAssignments", "22CIS0001_football"), {
        indexNo: "22CIS0001",
        sportId: "football",
        status: "active",
      });
      await setDoc(doc(db, "team_history", docId), {
        id: docId,
        sportId: "football",
        sport: "Football",
        year: "2024/2025",
        yearSlug: "2024-2025",
        createdAt: Timestamp.now(),
        memberCount: 1,
        members: [{ id: 1, name: "Kasun Perera", position: "Forward" }],
      });
    });
  });

  it("allows admins of the sport and superAdmin to read; denies public and other sports", async () => {
    await assertFails(getDoc(doc(unauthedDb(env), "team_history", docId)));
    await assertFails(getDoc(doc(studentDb(env, "stu-1", "22CIS0999"), "team_history", docId)));
    await assertFails(
      getDoc(doc(studentDb(env, "adm-badm", "22CIS0003", ["badminton"]), "team_history", docId))
    );
    await assertSucceeds(
      getDoc(doc(studentDb(env, "adm-fb", "22CIS0001", ["football"]), "team_history", docId))
    );
    await assertSucceeds(getDoc(doc(superAdminDb(env, "sa-1"), "team_history", docId)));
  });

  it("allows creating legacy sportId_yearSlug and Rev 3 sportId_yearSlug_rosterId snapshots and enforces immutability", async () => {
    const fbAdmin = studentDb(env, "adm-fb", "22CIS0001", ["football"]);
    await assertSucceeds(
      setDoc(doc(fbAdmin, "team_history", "football_2025-2026"), {
        id: "football_2025-2026",
        sportId: "football",
        sport: "Football",
        year: "2025/2026",
        yearSlug: "2025-2026",
        createdAt: Timestamp.now(),
        memberCount: 0,
        members: [],
      })
    );

    await assertSucceeds(
      setDoc(doc(fbAdmin, "team_history", "football_2025-2026_male"), {
        id: "football_2025-2026_male",
        sportId: "football",
        sport: "Football",
        year: "2025/2026",
        yearSlug: "2025-2026",
        rosterId: "male",
        rosterName: "Men's Team",
        gender: "Male",
        createdAt: Timestamp.now(),
        memberCount: 0,
        members: [],
      })
    );

    // Mismatched roster doc ID denied
    await assertFails(
      setDoc(doc(fbAdmin, "team_history", "football_2025-2026_wrong"), {
        id: "football_2025-2026_wrong",
        sportId: "football",
        yearSlug: "2025-2026",
        rosterId: "male",
        rosterName: "Men's Team",
        gender: "Male",
      })
    );

    // Mismatched doc ID denied
    await assertFails(
      setDoc(doc(fbAdmin, "team_history", "football_wrong-id"), {
        id: "football_wrong-id",
        sportId: "football",
        yearSlug: "2026-2027",
      })
    );

    // Overwriting existing snapshot denied
    await assertFails(
      setDoc(doc(fbAdmin, "team_history", docId), {
        id: docId,
        sportId: "football",
        yearSlug: "2024-2025",
      })
    );

    // Update and delete denied even for superAdmin
    const sa = superAdminDb(env, "sa-1");
    await assertFails(updateDoc(doc(sa, "team_history", docId), { memberCount: 99 }));
    await assertFails(deleteDoc(doc(sa, "team_history", docId)));
  });
});
