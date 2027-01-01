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
      await setDoc(doc(db, "sports/football/team", "m1"), {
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
      setDoc(doc(fbAdmin, "sports/football/team", "m3-legacy-reg"), {
        fullName: "Legacy Reg Player",
        position: "Midfielder",
        role: "Member",
        status: "active",
        gender: "Female",
        linkedIndexNo: "22CIS0277",
        addedBy: "adm-fb",
      })
    );
    await assertFails(
      setDoc(doc(fbAdmin, "sports/football/team", "m3-missing-gender"), {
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
        fullName: "Bad Role",
        position: "Goalie",
        role: "Owner",
        status: "active",
        gender: "Male",
        linkedIndexNo: "22CIS0275",
        addedBy: "adm-fb",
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
