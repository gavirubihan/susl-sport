import "server-only";
import { adminAuth, adminDb } from "./firebaseAdmin";
import { Errors } from "@/lib/api/errors";

export async function setStudentClaims(
  uid: string,
  indexNo: string,
  sportIds: string[] = []
): Promise<void> {
  await adminAuth.setCustomUserClaims(uid, {
    role: "student",
    indexNo,
    sportIds: [...sportIds].sort(),
  });
}

export async function setSuperAdminClaims(uid: string): Promise<void> {
  await adminAuth.setCustomUserClaims(uid, {
    role: "superAdmin",
  });
}

/**
 * Recomputes a student's `sportIds` custom claim from active `adminAssignments` documents.
 * Requires the composite index `adminAssignments (indexNo ASC, status ASC)`.
 */
export async function syncSportIds(indexNo: string): Promise<string[]> {
  const [student, active] = await Promise.all([
    adminDb.doc(`students/${indexNo}`).get(),
    adminDb
      .collection("adminAssignments")
      .where("indexNo", "==", indexNo)
      .where("status", "==", "active")
      .get(),
  ]);

  if (!student.exists) {
    throw Errors.notFound("Student");
  }

  const sportIds = active.docs.map((d) => d.get("sportId") as string).sort();
  await setStudentClaims(student.get("uid") as string, indexNo, sportIds);
  return sportIds;
}
