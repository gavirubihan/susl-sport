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

describe("Firestore rules: students", () => {
  let env: RulesTestEnvironment;
  const studentIndex = "22CIS0275";
  const otherIndex = "22CIS0999";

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
      await setDoc(doc(db, "students", studentIndex), {
        uid: "stu-1",
        fullName: "Kasun Perera",
        dob: Timestamp.fromDate(new Date("2002-05-10T00:00:00.000Z")),
        gender: "Male",
        universityEmail: "22cis0275@ms.sab.ac.lk",
        otherEmail: null,
        phone: "771234567",
        faculty: "Computing",
        department: "CIS",
        academicYear: "3rd Year",
        enrollmentYear: 2022,
        emergencyContact: null,
        photoURL: null,
        emailVerified: true,
        status: "active",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    });
  });

  it("allows student to read own doc and denies public and other students", async () => {
    await assertFails(getDoc(doc(unauthedDb(env), "students", studentIndex)));
    await assertFails(getDoc(doc(studentDb(env, "stu-2", otherIndex), "students", studentIndex)));
    await assertSucceeds(
      getDoc(doc(studentDb(env, "stu-1", studentIndex), "students", studentIndex))
    );
    await assertSucceeds(getDoc(doc(superAdminDb(env, "sa-1"), "students", studentIndex)));
  });

  it("denies create and delete for all client roles", async () => {
    const newStudent = { uid: "stu-3", fullName: "New", status: "active" };
    await assertFails(setDoc(doc(unauthedDb(env), "students", "22CIS0003"), newStudent));
    await assertFails(
      setDoc(doc(studentDb(env, "stu-3", "22CIS0003"), "students", "22CIS0003"), newStudent)
    );
    await assertFails(setDoc(doc(superAdminDb(env, "sa-1"), "students", "22CIS0003"), newStudent));
    await assertFails(deleteDoc(doc(studentDb(env, "stu-1", studentIndex), "students", studentIndex)));
    await assertFails(deleteDoc(doc(superAdminDb(env, "sa-1"), "students", studentIndex)));
  });

  it("allows student to update allowlisted profile fields only, never status or emailVerified", async () => {
    const selfDb = studentDb(env, "stu-1", studentIndex);
    await assertSucceeds(
      updateDoc(doc(selfDb, "students", studentIndex), {
        phone: "712345678",
        faculty: "Applied Sciences",
        gender: "Female",
        updatedAt: Timestamp.now(),
      })
    );
    await assertFails(
      updateDoc(doc(selfDb, "students", studentIndex), {
        gender: "Other",
      })
    );
    await assertFails(
      updateDoc(doc(selfDb, "students", studentIndex), {
        status: "suspended",
      })
    );
    await assertFails(
      updateDoc(doc(selfDb, "students", studentIndex), {
        universityEmail: "other@sab.ac.lk",
      })
    );
    await assertFails(
      updateDoc(doc(studentDb(env, "stu-2", otherIndex), "students", studentIndex), {
        phone: "700000000",
      })
    );
  });

  it("allows superAdmin to update status only, not arbitrary profile fields", async () => {
    const saDb = superAdminDb(env, "sa-1");
    await assertSucceeds(
      updateDoc(doc(saDb, "students", studentIndex), {
        status: "suspended",
        updatedAt: Timestamp.now(),
      })
    );
    await assertFails(
      updateDoc(doc(saDb, "students", studentIndex), {
        status: "invalid_status",
      })
    );
    await assertFails(
      updateDoc(doc(saDb, "students", studentIndex), {
        status: "pending_verification",
      })
    );
    await assertFails(
      updateDoc(doc(saDb, "students", studentIndex), {
        fullName: "Edited by Admin",
      })
    );

    // Suspended student cannot edit own profile
    await assertFails(
      updateDoc(doc(studentDb(env, "stu-1", studentIndex), "students", studentIndex), {
        phone: "700000000",
        updatedAt: Timestamp.now(),
      })
    );
  });
});
