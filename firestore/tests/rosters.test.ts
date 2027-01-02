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

describe("Firestore rules: sports/{id}/rosters", () => {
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
      await setDoc(doc(db, "sports/football/rosters", "male"), {
        id: "male",
        name: "Men's Team",
        gender: "Male",
        displayOrder: 1,
        status: "active",
        createdBy: "sa-1",
      });
      await setDoc(doc(db, "sports/football/rosters", "draft-squad"), {
        id: "draft-squad",
        name: "Draft Squad",
        gender: "Mixed",
        displayOrder: 3,
        status: "inactive",
        createdBy: "sa-1",
      });
    });
  });

  it("allows public reads for active rosters only; admins can read inactive rosters", async () => {
    await assertSucceeds(getDoc(doc(unauthedDb(env), "sports/football/rosters", "male")));
    await assertFails(getDoc(doc(unauthedDb(env), "sports/football/rosters", "draft-squad")));
    await assertSucceeds(
      getDoc(
        doc(studentDb(env, "adm-fb", "22CIS0001", ["football"]), "sports/football/rosters", "draft-squad")
      )
    );
  });

  it("validates create/update/delete by sport admin and denies unauthorized users", async () => {
    const fbAdmin = studentDb(env, "adm-fb", "22CIS0001", ["football"]);

    await assertSucceeds(
      setDoc(doc(fbAdmin, "sports/football/rosters", "male-a"), {
        id: "male-a",
        name: "Men's Team A",
        gender: "Male",
        displayOrder: 2,
        status: "active",
        createdBy: "adm-fb",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      })
    );

    // Invalid slug with underscore rejected
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/rosters", "male_b"), {
        id: "male_b",
        name: "Men's Team B",
        gender: "Male",
        displayOrder: 3,
        status: "active",
        createdBy: "adm-fb",
      })
    );

    // Invalid gender rejected
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/rosters", "other"), {
        id: "other",
        name: "Other Team",
        gender: "Other",
        displayOrder: 4,
        status: "active",
        createdBy: "adm-fb",
      })
    );

    // Forged createdBy rejected
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/rosters", "forged"), {
        id: "forged",
        name: "Forged Team",
        gender: "Mixed",
        displayOrder: 5,
        status: "active",
        createdBy: "someone-else",
      })
    );

    // Immutable id/createdBy on update
    await assertFails(
      updateDoc(doc(fbAdmin, "sports/football/rosters", "male"), {
        id: "renamed",
      })
    );
    await assertFails(
      updateDoc(doc(fbAdmin, "sports/football/rosters", "male"), {
        createdBy: "adm-fb",
      })
    );

    // Valid update & delete
    await assertSucceeds(
      updateDoc(doc(fbAdmin, "sports/football/rosters", "male"), {
        name: "Varsity Men's Team",
        displayOrder: 1,
      })
    );
    await assertSucceeds(deleteDoc(doc(fbAdmin, "sports/football/rosters", "draft-squad")));

    // Unauthorized denied
    await assertFails(
      deleteDoc(doc(studentDb(env, "adm-badm", "22CIS0003", ["badminton"]), "sports/football/rosters", "male"))
    );
    await assertSucceeds(
      updateDoc(doc(superAdminDb(env, "sa-1"), "sports/football/rosters", "male"), {
        status: "inactive",
      })
    );
  });
});
