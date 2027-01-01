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

describe("Firestore rules: sports", () => {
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
      await setDoc(doc(db, "superAdmins", "sa-1"), {
        fullName: "Super Admin",
        staffEmail: "sa@sab.ac.lk",
        status: "active",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(db, "adminAssignments", "22CIS0001_football"), {
        indexNo: "22CIS0001",
        studentUid: "stu-1",
        sportId: "football",
        status: "active",
      });
      await setDoc(doc(db, "adminAssignments", "22CIS0002_football"), {
        indexNo: "22CIS0002",
        studentUid: "stu-2",
        sportId: "football",
        status: "revoked",
      });
      await setDoc(doc(db, "sports", "football"), {
        name: "Football",
        slug: "football",
        participationType: "Team Sports",
        venueType: "Outdoor",
        description: "University football club.",
        status: "active",
        coverImageUrl: "",
        coverImagePublicId: "",
        logoUrl: "",
        logoPublicId: "",
        coachName: "Coach A",
        contactEmail: "football@sab.ac.lk",
        contactPhone: "0452280000",
        createdBy: "sa-1",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
      await setDoc(doc(db, "sports", "chess"), {
        name: "Chess",
        slug: "chess",
        participationType: "Individual",
        venueType: "Indoor",
        description: "Archived chess club.",
        status: "inactive",
        coverImageUrl: "",
        coverImagePublicId: "",
        logoUrl: "",
        logoPublicId: "",
        coachName: "",
        contactEmail: "",
        contactPhone: "",
        createdBy: "sa-1",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    });
  });

  it("allows public reads of active sports only; admins can read inactive sports", async () => {
    await assertSucceeds(getDoc(doc(unauthedDb(env), "sports", "football")));
    await assertFails(getDoc(doc(unauthedDb(env), "sports", "chess")));
    await assertSucceeds(getDoc(doc(superAdminDb(env, "sa-1"), "sports", "chess")));
  });

  it("allows superAdmin create when slug matches doc ID and createdBy matches caller", async () => {
    const sa = superAdminDb(env, "sa-1");
    await assertSucceeds(
      setDoc(doc(sa, "sports", "badminton"), {
        name: "Badminton",
        slug: "badminton",
        participationType: "Individual",
        venueType: "Indoor",
        description: "Indoor badminton program.",
        status: "active",
        createdBy: "sa-1",
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      })
    );
    await assertFails(
      setDoc(doc(sa, "sports", "rugby"), {
        name: "Rugby",
        slug: "wrong-slug",
        status: "active",
        createdBy: "sa-1",
      })
    );
    await assertFails(
      setDoc(doc(studentDb(env, "stu-1", "22CIS0001", ["football"]), "sports", "cricket"), {
        name: "Cricket",
        slug: "cricket",
        status: "active",
        createdBy: "stu-1",
      })
    );
  });

  it("enforces Sport Admin field allowlist and blocks revoked or cross-sport admins", async () => {
    const footballAdmin = studentDb(env, "stu-1", "22CIS0001", ["football"]);
    await assertSucceeds(
      updateDoc(doc(footballAdmin, "sports", "football"), {
        coachName: "Coach B",
        logoUrl: "https://res.cloudinary.com/demo/image/upload/v1/sports/football/logo/badge.webp",
        logoPublicId: "sports/football/logo/badge",
        updatedAt: Timestamp.now(),
      })
    );
    await assertFails(
      updateDoc(doc(footballAdmin, "sports", "football"), {
        status: "inactive",
      })
    );
    await assertFails(
      updateDoc(doc(footballAdmin, "sports", "football"), {
        name: "Soccer",
      })
    );
    await assertFails(
      updateDoc(doc(footballAdmin, "sports", "chess"), {
        coachName: "Unauthorized",
      })
    );

    const revokedAdmin = studentDb(env, "stu-2", "22CIS0002", ["football"]);
    await assertFails(
      updateDoc(doc(revokedAdmin, "sports", "football"), {
        coachName: "Revoked",
      })
    );
  });

  it("prevents superAdmin from changing immutable fields and denies client delete", async () => {
    const sa = superAdminDb(env, "sa-1");
    await assertSucceeds(updateDoc(doc(sa, "sports", "football"), { name: "Varsity Football" }));
    await assertFails(updateDoc(doc(sa, "sports", "football"), { slug: "soccer" }));
    await assertFails(updateDoc(doc(sa, "sports", "football"), { createdBy: "someone-else" }));
    await assertFails(deleteDoc(doc(sa, "sports", "football")));
  });
});
