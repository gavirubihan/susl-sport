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

describe("Firestore rules: otpVerifications", () => {
  let env: RulesTestEnvironment;
  const indexNo = "22CIS0275";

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
      await setDoc(doc(db, "otpVerifications", indexNo), {
        otpHash: "deadbeef",
        purpose: "email_verification",
        attempts: 0,
        expiresAt: Timestamp.fromMillis(Date.now() + 600_000),
        createdAt: Timestamp.now(),
      });
    });
  });

  const payload = {
    otpHash: "cafebabe",
    purpose: "email_verification",
    attempts: 0,
    expiresAt: Timestamp.fromMillis(Date.now() + 600_000),
    createdAt: Timestamp.now(),
  };

  it("denies all read/write access for unauthenticated, student, and superAdmin", async () => {
    for (const db of [
      unauthedDb(env),
      studentDb(env, "stu-1", indexNo, ["football"]),
      superAdminDb(env, "sa-1"),
    ]) {
      await assertFails(getDoc(doc(db, "otpVerifications", indexNo)));
      await assertFails(setDoc(doc(db, "otpVerifications", "22CIS0009"), payload));
      await assertFails(updateDoc(doc(db, "otpVerifications", indexNo), { attempts: 0 }));
      await assertFails(deleteDoc(doc(db, "otpVerifications", indexNo)));
    }
  });
});
