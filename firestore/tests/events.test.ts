import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import {
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  cleanupTestEnv,
  clearFirestore,
  initTestEnv,
  studentDb,
  superAdminDb,
  unauthedDb,
} from "./_setup";

describe("Firestore rules: events & collection group", () => {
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
      await setDoc(doc(db, "sports/football/events", "e1"), {
        title: "Varsity Opener",
        type: "Match",
        date: Timestamp.fromMillis(Date.now() + 86_400_000),
        time: "16:00",
        location: "Main Ground",
        description: "Season opener",
        status: "Scheduled",
        sportId: "football",
        sportName: "Football",
        isPosted: true,
        createdBy: "adm-fb",
      });
    });
  });

  it("allows public reads directly and via collection group query", async () => {
    const pub = unauthedDb(env);
    await assertSucceeds(getDoc(doc(pub, "sports/football/events", "e1")));
    await assertSucceeds(
      getDocs(query(collectionGroup(pub, "events"), where("status", "==", "Scheduled")))
    );
  });

  it("enforces sportId & createdBy integrity on create/update and denies cross-sport admins", async () => {
    const fbAdmin = studentDb(env, "adm-fb", "22CIS0001", ["football"]);
    await assertSucceeds(
      setDoc(doc(fbAdmin, "sports/football/events", "e2"), {
        title: "Friendly Match",
        type: "Match",
        date: Timestamp.now(),
        time: "15:00",
        location: "Main Ground",
        status: "Scheduled",
        sportId: "football",
        sportName: "Football",
        createdBy: "adm-fb",
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/events", "bad-sport"), {
        title: "Mismatch",
        sportId: "badminton",
        createdBy: "adm-fb",
      })
    );
    await assertFails(
      updateDoc(doc(fbAdmin, "sports/football/events", "e1"), {
        sportId: "cricket",
      })
    );
    await assertFails(
      updateDoc(doc(fbAdmin, "sports/football/events", "e1"), {
        createdBy: "other-uid",
      })
    );
    await assertFails(
      deleteDoc(doc(studentDb(env, "adm-badm", "22CIS0002", ["badminton"]), "sports/football/events", "e1"))
    );
    await assertSucceeds(deleteDoc(doc(superAdminDb(env, "sa-1"), "sports/football/events", "e1")));
  });
});
