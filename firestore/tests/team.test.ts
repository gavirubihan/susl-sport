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

describe("Firestore rules: sports/{id}/team", () => {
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
      await setDoc(doc(db, "registrations", "22CIS0275_football"), {
        indexNo: "22CIS0275",
        sportId: "football",
        studentUid: "stu-22cis0275",
        status: "active",
        gender: "Male",
      });
      await setDoc(doc(db, "registrations", "22CIS0277_football"), {
        indexNo: "22CIS0277",
        sportId: "football",
        studentUid: "stu-22cis0277",
        status: "active",
      });
      await setDoc(doc(db, "registrations", "22CIS0276_football"), {
        indexNo: "22CIS0276",
        sportId: "football",
        studentUid: "stu-22cis0276",
        status: "cancelled",
      });
      await setDoc(doc(db, "sports/football/rosters", "male"), {
        id: "male",
        name: "Men's Team",
        gender: "Male",
        displayOrder: 1,
        status: "active",
        createdBy: "sa-1",
      });
      await setDoc(doc(db, "sports/football/rosters", "female"), {
        id: "female",
        name: "Women's Team",
        gender: "Female",
        displayOrder: 2,
        status: "active",
        createdBy: "sa-1",
      });
      await setDoc(doc(db, "sports/football/rosters", "mixed"), {
        id: "mixed",
        name: "Mixed Squad",
        gender: "Mixed",
        displayOrder: 3,
        status: "active",
        createdBy: "sa-1",
      });
      await setDoc(doc(db, "sports/football/team", "m1"), {
        rosterId: "male",
        fullName: "Kasun Perera",
        position: "Forward",
        role: "Captain",
        status: "active",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
        addedBy: "sa-1",
      });
      await setDoc(doc(db, "sports/football/team", "m2"), {
        fullName: "Inactive Member",
        position: "Defender",
        role: "Member",
        status: "inactive",
        addedBy: "sa-1",
      });
    });
  });

  it("allows public reads for active members only; admins can read inactive members", async () => {
    await assertSucceeds(getDoc(doc(unauthedDb(env), "sports/football/team", "m1")));
    await assertFails(getDoc(doc(unauthedDb(env), "sports/football/team", "m2")));
    await assertSucceeds(
      getDoc(doc(studentDb(env, "adm-fb", "22CIS0001", ["football"]), "sports/football/team", "m2"))
    );
  });

  it("allows sport admin create/update/delete and denies public, cross-sport, and revoked admins", async () => {
    const fbAdmin = studentDb(env, "adm-fb", "22CIS0001", ["football"]);
    await assertSucceeds(
      setDoc(doc(fbAdmin, "sports/football/team", "m3"), {
        rosterId: "male",
        fullName: "New Player",
        position: "Midfielder",
        role: "Member",
        status: "active",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
        addedBy: "adm-fb",
      })
    );
    await assertSucceeds(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-mixed"), {
        rosterId: "mixed",
        fullName: "Mixed Player",
        position: "Midfielder",
        role: "Member",
        status: "active",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
        addedBy: "adm-fb",
      })
    );
    await assertSucceeds(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-legacy-reg"), {
        rosterId: "female",
        fullName: "Legacy Reg Player",
        position: "Midfielder",
        role: "Member",
        status: "active",
        gender: "Female",
        linkedIndexNo: "22CIS0277",
        addedBy: "adm-fb",
      })
    );
    // Missing or nonexistent rosterId rejected
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-no-roster"), {
        fullName: "No Roster",
        position: "Midfielder",
        role: "Member",
        status: "active",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
        addedBy: "adm-fb",
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-bad-roster"), {
        rosterId: "does-not-exist",
        fullName: "Bad Roster",
        position: "Midfielder",
        role: "Member",
        status: "active",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
        addedBy: "adm-fb",
      })
    );
    // Member gender incompatible with target roster gender rejected
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-wrong-roster-gender"), {
        rosterId: "female",
        fullName: "Wrong Squad Gender",
        position: "Midfielder",
        role: "Member",
        status: "active",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
        addedBy: "adm-fb",
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-missing-gender"), {
        rosterId: "male",
        fullName: "Missing Gender",
        position: "Midfielder",
        role: "Member",
        status: "active",
        linkedIndexNo: "22CIS0275",
        addedBy: "adm-fb",
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-invalid-gender"), {
        rosterId: "male",
        fullName: "Invalid Gender",
        position: "Midfielder",
        role: "Member",
        status: "active",
        gender: "Other",
        linkedIndexNo: "22CIS0275",
        addedBy: "adm-fb",
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-mismatch-gender"), {
        rosterId: "female",
        fullName: "Mismatched Gender",
        position: "Midfielder",
        role: "Member",
        status: "active",
        gender: "Female",
        linkedIndexNo: "22CIS0275",
        addedBy: "adm-fb",
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-missing"), {
        rosterId: "male",
        fullName: "Missing Index",
        position: "Midfielder",
        role: "Member",
        status: "active",
        gender: "Male",
        addedBy: "adm-fb",
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-unreg"), {
        rosterId: "male",
        fullName: "Unregistered Student",
        position: "Midfielder",
        role: "Member",
        status: "active",
        gender: "Male",
        linkedIndexNo: "22CIS9999",
        addedBy: "adm-fb",
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-cancelled"), {
        rosterId: "male",
        fullName: "Cancelled Student",
        position: "Midfielder",
        role: "Member",
        status: "active",
        gender: "Male",
        linkedIndexNo: "22CIS0276",
        addedBy: "adm-fb",
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/team", "m4"), {
        rosterId: "male",
        fullName: "Bad Role",
        position: "Goalie",
        role: "Owner",
        status: "active",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
        addedBy: "adm-fb",
      })
    );
    // Moving m1 from male -> mixed succeeds; male -> female fails
    await assertSucceeds(
      updateDoc(doc(fbAdmin, "sports/football/team", "m1"), {
        rosterId: "mixed",
      })
    );
    await assertFails(
      updateDoc(doc(fbAdmin, "sports/football/team", "m1"), {
        rosterId: "female",
      })
    );
    await assertSucceeds(
      updateDoc(doc(fbAdmin, "sports/football/team", "m1"), {
        position: "Midfielder",
        role: "Captain",
        status: "active",
        linkedIndexNo: "22CIS0275",
        addedBy: "sa-1",
      })
    );
    await assertFails(
      updateDoc(doc(fbAdmin, "sports/football/team", "m1"), {
        position: "Midfielder",
        role: "Captain",
        status: "active",
        gender: "Female",
        linkedIndexNo: "22CIS0275",
        addedBy: "sa-1",
      })
    );
    await assertFails(
      updateDoc(doc(fbAdmin, "sports/football/team", "m1"), {
        position: "Midfielder",
        role: "Captain",
        status: "active",
        gender: null,
        linkedIndexNo: "22CIS0275",
        addedBy: "sa-1",
      })
    );
    // Old member without gender: editing other fields works, setting invalid gender fails, setting valid gender once works
    await assertSucceeds(
      updateDoc(doc(fbAdmin, "sports/football/team", "m2"), {
        position: "Keeper",
      })
    );
    await assertFails(
      updateDoc(doc(fbAdmin, "sports/football/team", "m2"), {
        gender: "Other",
      })
    );
    await assertSucceeds(
      updateDoc(doc(fbAdmin, "sports/football/team", "m2"), {
        gender: "Female",
      })
    );
    await assertFails(
      updateDoc(doc(fbAdmin, "sports/football/team", "m2"), {
        gender: "Male",
      })
    );
    // publicContactEmail is allowed only for Captain, must be null otherwise
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-noncap-email"), {
        rosterId: "male",
        fullName: "Non Captain Email",
        position: "Midfielder",
        role: "Member",
        status: "active",
        gender: "Male",
        publicContactEmail: "mem@gmail.com",
        linkedIndexNo: "22CIS0275",
        addedBy: "adm-fb",
      })
    );
    await assertSucceeds(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-cap-email"), {
        rosterId: "male",
        fullName: "Captain Email",
        position: "Midfielder",
        role: "Captain",
        status: "active",
        gender: "Male",
        publicContactEmail: "cap@gmail.com",
        linkedIndexNo: "22CIS0275",
        addedBy: "adm-fb",
      })
    );
    await assertFails(
      updateDoc(doc(fbAdmin, "sports/football/team", "m3-cap-email"), {
        role: "Member",
      })
    );
    await assertSucceeds(
      updateDoc(doc(fbAdmin, "sports/football/team", "m3-cap-email"), {
        role: "Member",
        publicContactEmail: null,
      })
    );
    await assertFails(
      updateDoc(doc(fbAdmin, "sports/football/team", "m1"), {
        position: "Midfielder",
        role: "Captain",
        status: "active",
        linkedIndexNo: "22CIS9999",
        addedBy: "sa-1",
      })
    );
    await assertFails(
      updateDoc(doc(fbAdmin, "sports/football/team", "m1"), {
        position: "Midfielder",
        role: "Captain",
        status: "active",
        addedBy: "forged-uid",
      })
    );
    await assertSucceeds(deleteDoc(doc(fbAdmin, "sports/football/team", "m2")));

    await assertFails(
      deleteDoc(doc(studentDb(env, "adm-rev", "22CIS0002", ["football"]), "sports/football/team", "m1"))
    );
    await assertFails(
      updateDoc(doc(studentDb(env, "adm-badm", "22CIS0003", ["badminton"]), "sports/football/team", "m1"), {
        position: "Hacked",
        role: "Captain",
        status: "active",
        addedBy: "sa-1",
      })
    );
    await assertSucceeds(
      updateDoc(doc(superAdminDb(env, "sa-1"), "sports/football/team", "m1"), {
        position: "Striker",
        role: "Captain",
        status: "active",
        addedBy: "sa-1",
        updatedAt: Timestamp.now(),
      })
    );
  });
});
