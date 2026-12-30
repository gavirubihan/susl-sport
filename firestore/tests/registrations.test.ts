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

describe("Firestore rules: registrations", () => {
  let env: RulesTestEnvironment;
  const regId = "22CIS0275_football";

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
        staffEmail: "sa@sab.ac.lk",
        status: "active",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(db, "adminAssignments", "22CIS0001_football"), {
        indexNo: "22CIS0001",
        studentUid: "adm-fb",
        sportId: "football",
        status: "active",
      });
      await setDoc(doc(db, "adminAssignments", "22CIS0002_football"), {
        indexNo: "22CIS0002",
        studentUid: "adm-revoked",
        sportId: "football",
        status: "revoked",
      });
      await setDoc(doc(db, "adminAssignments", "22CIS0003_badminton"), {
        indexNo: "22CIS0003",
        studentUid: "adm-badm",
        sportId: "badminton",
        status: "active",
      });
      await setDoc(doc(db, "registrations", regId), {
        indexNo: "22CIS0275",
        sportId: "football",
        studentUid: "stu-1",
        status: "active",
        fullName: "Kasun Perera",
        universityEmail: "22cis0275@ms.sab.ac.lk",
        phone: "771234567",
        registeredAt: Timestamp.now(),
        cancelledAt: null,
      });
    });
  });

  it("allows own student, sport admin, and superAdmin reads; denies public, other students, cross-sport, and revoked admins", async () => {
    await assertFails(getDoc(doc(unauthedDb(env), "registrations", regId)));
    await assertFails(getDoc(doc(studentDb(env, "stu-other", "22CIS0999"), "registrations", regId)));
    await assertFails(
      getDoc(doc(studentDb(env, "adm-badm", "22CIS0003", ["badminton"]), "registrations", regId))
    );
    await assertFails(
      getDoc(doc(studentDb(env, "adm-revoked", "22CIS0002", ["football"]), "registrations", regId))
    );

    await assertSucceeds(getDoc(doc(studentDb(env, "stu-1", "22CIS0275"), "registrations", regId)));
    await assertSucceeds(
      getDoc(doc(studentDb(env, "adm-fb", "22CIS0001", ["football"]), "registrations", regId))
    );
    await assertSucceeds(getDoc(doc(superAdminDb(env, "sa-1"), "registrations", regId)));
  });

  it("denies client create and delete for all roles", async () => {
    const payload = {
      indexNo: "22CIS0275",
      sportId: "badminton",
      studentUid: "stu-1",
      status: "active",
    };
    await assertFails(setDoc(doc(unauthedDb(env), "registrations", "22CIS0275_badminton"), payload));
    await assertFails(
      setDoc(doc(studentDb(env, "stu-1", "22CIS0275"), "registrations", "22CIS0275_badminton"), payload)
    );
    await assertFails(
      setDoc(doc(superAdminDb(env, "sa-1"), "registrations", "22CIS0275_badminton"), payload)
    );
    await assertFails(deleteDoc(doc(superAdminDb(env, "sa-1"), "registrations", regId)));
  });

  it("allows admins of the sport to update status and cancelledAt only", async () => {
    const fbAdmin = studentDb(env, "adm-fb", "22CIS0001", ["football"]);
    await assertSucceeds(
      updateDoc(doc(fbAdmin, "registrations", regId), {
        status: "waitlisted",
        cancelledAt: null,
      })
    );
    await assertFails(
      updateDoc(doc(fbAdmin, "registrations", regId), {
        status: "invalid",
      })
    );
    await assertFails(
      updateDoc(doc(fbAdmin, "registrations", regId), {
        fullName: "Tampered Name",
      })
    );

    const sa = superAdminDb(env, "sa-1");
    await assertSucceeds(
      updateDoc(doc(sa, "registrations", regId), {
        status: "cancelled",
        cancelledAt: Timestamp.now(),
      })
    );

    await assertFails(
      updateDoc(doc(studentDb(env, "stu-1", "22CIS0275"), "registrations", regId), {
        status: "cancelled",
      })
    );
    await assertFails(
      updateDoc(doc(studentDb(env, "adm-revoked", "22CIS0002", ["football"]), "registrations", regId), {
        status: "cancelled",
      })
    );
  });
});
