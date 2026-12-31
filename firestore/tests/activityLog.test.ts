import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from "firebase/firestore";
import {
  cleanupTestEnv,
  clearFirestore,
  initTestEnv,
  studentDb,
  superAdminDb,
  unauthedDb,
} from "./_setup";

describe("Firestore rules: activityLog", () => {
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
      await setDoc(doc(db, "adminAssignments", "22CIS0002_football"), {
        indexNo: "22CIS0002",
        sportId: "football",
        status: "revoked",
      });
      await setDoc(doc(db, "activityLog", "log-1"), {
        actorUid: "sa-1",
        actorName: "Super Admin",
        action: "sport.create",
        sportId: "football",
        targetId: "football",
        timestamp: Timestamp.now(),
      });
    });
  });

  it("allows only superAdmin to read activityLog", async () => {
    await assertSucceeds(getDoc(doc(superAdminDb(env, "sa-1"), "activityLog", "log-1")));
    await assertFails(
      getDoc(doc(studentDb(env, "adm-fb", "22CIS0001", ["football"]), "activityLog", "log-1"))
    );
    await assertFails(getDoc(doc(unauthedDb(env), "activityLog", "log-1")));
  });

  it("allows admins to append with matching actorUid and request.time; denies forged/non-admin writes and edits/deletes", async () => {
    const fbAdmin = studentDb(env, "adm-fb", "22CIS0001", ["football"]);
    await assertSucceeds(
      setDoc(doc(fbAdmin, "activityLog", "log-2"), {
        actorUid: "adm-fb",
        action: "roster.update",
        sportId: "football",
        timestamp: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "activityLog", "log-forged"), {
        actorUid: "someone-else",
        action: "roster.update",
        timestamp: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "activityLog", "log-cross-sport"), {
        actorUid: "adm-fb",
        action: "roster.update",
        sportId: "badminton",
        timestamp: serverTimestamp(),
      })
    );
    await assertFails(
      setDoc(
        doc(studentDb(env, "adm-rev", "22CIS0002", ["football"]), "activityLog", "log-revoked"),
        {
          actorUid: "adm-rev",
          action: "roster.update",
          sportId: "football",
          timestamp: serverTimestamp(),
        }
      )
    );
    await assertFails(
      setDoc(doc(studentDb(env, "stu-1", "22CIS0999", []), "activityLog", "log-stu"), {
        actorUid: "stu-1",
        action: "sneaky",
        timestamp: serverTimestamp(),
      })
    );

    const sa = superAdminDb(env, "sa-1");
    await assertFails(updateDoc(doc(sa, "activityLog", "log-1"), { action: "tampered" }));
    await assertFails(deleteDoc(doc(sa, "activityLog", "log-1")));
  });
});
