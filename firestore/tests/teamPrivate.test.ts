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

describe("Firestore rules: sports/{id}/teamPrivate", () => {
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
      await setDoc(doc(db, "sports/football/teamPrivate", "m1"), {
        contactNumber: "0771234567",
        updatedAt: Timestamp.now(),
      });
    });
  });

  it("denies public, regular students, cross-sport, and revoked admins completely", async () => {
    for (const db of [
      unauthedDb(env),
      studentDb(env, "stu-1", "22CIS0999", []),
      studentDb(env, "adm-badm", "22CIS0003", ["badminton"]),
      studentDb(env, "adm-rev", "22CIS0002", ["football"]),
    ]) {
      await assertFails(getDoc(doc(db, "sports/football/teamPrivate", "m1")));
      await assertFails(
        setDoc(doc(db, "sports/football/teamPrivate", "m2"), { contactNumber: "0700000000" })
      );
      await assertFails(
        updateDoc(doc(db, "sports/football/teamPrivate", "m1"), { contactNumber: "0700000000" })
      );
      await assertFails(deleteDoc(doc(db, "sports/football/teamPrivate", "m1")));
    }
  });

  it("allows active sport admin and superAdmin full CRUD", async () => {
    const fbAdmin = studentDb(env, "adm-fb", "22CIS0001", ["football"]);
    await assertSucceeds(getDoc(doc(fbAdmin, "sports/football/teamPrivate", "m1")));
    await assertSucceeds(
      setDoc(doc(fbAdmin, "sports/football/teamPrivate", "m2"), {
        contactNumber: "0711111111",
        updatedAt: Timestamp.now(),
      })
    );
    await assertSucceeds(
      updateDoc(doc(fbAdmin, "sports/football/teamPrivate", "m1"), {
        contactNumber: "0779999999",
      })
    );
    await assertSucceeds(deleteDoc(doc(superAdminDb(env, "sa-1"), "sports/football/teamPrivate", "m2")));
  });
});
