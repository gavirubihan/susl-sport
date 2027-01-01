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

describe("Firestore rules: adminAssignments", () => {
  let env: RulesTestEnvironment;
  const id = "22CIS0275_football";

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
      await setDoc(doc(db, "adminAssignments", id), {
        indexNo: "22CIS0275",
        studentUid: "stu-1",
        adminName: "Kasun Perera",
        sportId: "football",
        sportName: "Football",
        assignedBy: "sa-1",
        status: "active",
        assignedAt: Timestamp.now(),
        revokedAt: null,
      });
    });
  });

  it("allows superAdmin, owning student, and same-sport admin reads; denies public, other students, and cross-sport admins", async () => {
    await assertSucceeds(getDoc(doc(superAdminDb(env, "sa-1"), "adminAssignments", id)));
    await assertSucceeds(
      getDoc(doc(studentDb(env, "stu-1", "22CIS0275", ["football"]), "adminAssignments", id))
    );
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "students", "22CIS0300"), { status: "active" });
      await setDoc(doc(ctx.firestore(), "adminAssignments", "22CIS0300_football"), {
        indexNo: "22CIS0300",
        studentUid: "stu-3",
        adminName: "Co Admin",
        sportId: "football",
        sportName: "Football",
        assignedBy: "sa-1",
        status: "active",
        assignedAt: Timestamp.now(),
        revokedAt: null,
      });
    });
    await assertSucceeds(
      getDoc(doc(studentDb(env, "stu-3", "22CIS0300", ["football"]), "adminAssignments", id))
    );
    await assertFails(
      getDoc(doc(studentDb(env, "stu-4", "22CIS0400", ["cricket"]), "adminAssignments", id))
    );
    await assertFails(getDoc(doc(unauthedDb(env), "adminAssignments", id)));
    await assertFails(getDoc(doc(studentDb(env, "stu-2", "22CIS0999"), "adminAssignments", id)));
  });

  it("denies all client writes (server-only route)", async () => {
    const sa = superAdminDb(env, "sa-1");
    const sportAdmin = studentDb(env, "stu-1", "22CIS0275", ["football"]);
    await assertFails(
      setDoc(doc(sa, "adminAssignments", "22CIS0002_cricket"), {
        indexNo: "22CIS0002",
        sportId: "cricket",
        status: "active",
      })
    );
    await assertFails(
      setDoc(doc(sportAdmin, "adminAssignments", "22CIS0002_football"), {
        indexNo: "22CIS0002",
        sportId: "football",
        status: "active",
      })
    );
    await assertFails(updateDoc(doc(sa, "adminAssignments", id), { status: "revoked" }));
    await assertFails(deleteDoc(doc(sa, "adminAssignments", id)));
  });
});
