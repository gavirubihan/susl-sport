import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { deleteDoc, doc, getDoc, setDoc, updateDoc } from "firebase/firestore";
import {
  cleanupTestEnv,
  clearFirestore,
  initTestEnv,
  studentDb,
  superAdminDb,
  unauthedDb,
} from "./_setup";

describe("Firestore rules: sports/{id}/practiceSessions", () => {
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
      await setDoc(doc(db, "superAdmins", "sa-1"), { status: "active" });
      await setDoc(doc(db, "adminAssignments", "22CIS0001_football"), {
        indexNo: "22CIS0001",
        sportId: "football",
        status: "active",
      });
      await setDoc(doc(db, "sports/football/practiceSessions", "s1"), {
        day: "Monday",
        startTime: "16:00",
        endTime: "18:00",
        startMinutes: 960,
        sessionType: "Training",
        location: "Main Ground",
      });
    });
  });

  it("allows public reads", async () => {
    await assertSucceeds(getDoc(doc(unauthedDb(env), "sports/football/practiceSessions", "s1")));
  });

  it("validates weekday and 24h HH:MM times for admin writes and denies unauthorized roles", async () => {
    const fbAdmin = studentDb(env, "adm-fb", "22CIS0001", ["football"]);
    await assertSucceeds(
      setDoc(doc(fbAdmin, "sports/football/practiceSessions", "s2"), {
        day: "Wednesday",
        startTime: "07:30",
        endTime: "09:00",
        startMinutes: 450,
        sessionType: "Strength & Conditioning",
        location: "Gym",
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/practiceSessions", "bad-day"), {
        day: "Funday",
        startTime: "07:30",
        endTime: "09:00",
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/practiceSessions", "bad-time"), {
        day: "Friday",
        startTime: "25:00",
        endTime: "26:00",
      })
    );
    await assertFails(
      updateDoc(doc(studentDb(env, "stu-2", "22CIS0999"), "sports/football/practiceSessions", "s1"), {
        location: "Unauthorized",
      })
    );
    await assertSucceeds(
      deleteDoc(doc(superAdminDb(env, "sa-1"), "sports/football/practiceSessions", "s1"))
    );
  });
});
