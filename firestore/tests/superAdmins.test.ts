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

describe("Firestore rules: superAdmins", () => {
  let env: RulesTestEnvironment;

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
      await setDoc(doc(db, "superAdmins", "sa-1"), {
        fullName: "Super Admin One",
        staffEmail: "sa1@sab.ac.lk",
        status: "active",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(db, "superAdmins", "sa-2"), {
        fullName: "Super Admin Two",
        staffEmail: "sa2@sab.ac.lk",
        status: "active",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    });
  });

  it("allows reading own superAdmin document only", async () => {
    await assertSucceeds(getDoc(doc(superAdminDb(env, "sa-1"), "superAdmins", "sa-1")));
    await assertFails(getDoc(doc(superAdminDb(env, "sa-1"), "superAdmins", "sa-2")));
    await assertFails(getDoc(doc(studentDb(env, "stu-1", "22CIS0001"), "superAdmins", "sa-1")));
    await assertFails(getDoc(doc(unauthedDb(env), "superAdmins", "sa-1")));
  });

  it("denies all client writes to superAdmins", async () => {
    const sa = superAdminDb(env, "sa-1");
    await assertFails(
      setDoc(doc(sa, "superAdmins", "sa-3"), {
        fullName: "Fake",
        staffEmail: "fake@sab.ac.lk",
        status: "active",
      })
    );
    await assertFails(updateDoc(doc(sa, "superAdmins", "sa-1"), { status: "inactive" }));
    await assertFails(deleteDoc(doc(sa, "superAdmins", "sa-1")));
  });
});
