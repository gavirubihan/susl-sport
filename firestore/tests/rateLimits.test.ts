import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { assertFails, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, Timestamp, updateDoc } from "firebase/firestore";
import {
  cleanupTestEnv,
  clearFirestore,
  initTestEnv,
  studentDb,
  superAdminDb,
  unauthedDb,
} from "./_setup";

describe("Firestore rules: rateLimits", () => {
  let env: RulesTestEnvironment;
  const docId = "test-rate-limit-hash";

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
        fullName: "Super Admin",
        staffEmail: "admin@sab.ac.lk",
        status: "active",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(db, "rateLimits", docId), {
        count: 1,
        windowStart: Timestamp.now(),
        expiresAt: Timestamp.fromMillis(Date.now() + 60_000),
      });
    });
  });

  const payload = {
    count: 99,
    windowStart: Timestamp.now(),
    expiresAt: Timestamp.fromMillis(Date.now() + 60_000),
  };

  it("denies unauthenticated read, create, update, and delete", async () => {
    const db = unauthedDb(env);
    await assertFails(getDoc(doc(db, "rateLimits", docId)));
    await assertFails(setDoc(doc(db, "rateLimits", "new-key"), payload));
    await assertFails(updateDoc(doc(db, "rateLimits", docId), { count: 0 }));
    await assertFails(deleteDoc(doc(db, "rateLimits", docId)));
  });

  it("denies student and sport admin read, create, update, and delete", async () => {
    const student = studentDb(env, "stu-1", "22CIS0001", []);
    await assertFails(getDoc(doc(student, "rateLimits", docId)));
    await assertFails(setDoc(doc(student, "rateLimits", "stu-key"), payload));
    await assertFails(updateDoc(doc(student, "rateLimits", docId), { count: 0 }));
    await assertFails(deleteDoc(doc(student, "rateLimits", docId)));

    const sportAdmin = studentDb(env, "stu-2", "22CIS0002", ["football"]);
    await assertFails(getDoc(doc(sportAdmin, "rateLimits", docId)));
    await assertFails(setDoc(doc(sportAdmin, "rateLimits", "adm-key"), payload));
    await assertFails(updateDoc(doc(sportAdmin, "rateLimits", docId), { count: 0 }));
    await assertFails(deleteDoc(doc(sportAdmin, "rateLimits", docId)));
  });

  it("denies even superAdmin client access (server-only collection)", async () => {
    const sa = superAdminDb(env, "sa-1");
    await assertFails(getDoc(doc(sa, "rateLimits", docId)));
    await assertFails(setDoc(doc(sa, "rateLimits", "sa-key"), payload));
    await assertFails(updateDoc(doc(sa, "rateLimits", docId), { count: 0 }));
    await assertFails(deleteDoc(doc(sa, "rateLimits", docId)));
  });
});
