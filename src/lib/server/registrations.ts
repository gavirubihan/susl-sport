import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminDb } from "./firebaseAdmin";
import type { Caller } from "./auth";
import { getActiveSport } from "./sports";
import { Errors } from "@/lib/api/errors";
import { GENDERS, SUSL_FACULTIES, type Faculty, type Gender } from "@/lib/contracts/auth";
import { toIsoString } from "@/lib/contracts/sports";
import type {
  RegistrationStatus,
  StudentRegistrationItem,
} from "@/lib/contracts/registrations";

/**
 * Registers the signed-in student for an active sport using a Firestore transaction
 * and composite doc ID `{indexNo}_{sportId}` so concurrent requests cannot create duplicates.
 */
export async function registerStudent(
  caller: Caller,
  sportId: string
): Promise<{ regId: string; status: "active" }> {
  if (!caller.indexNo) {
    throw Errors.forbidden();
  }

  await getActiveSport(sportId); // throws 404 NOT_FOUND for missing or inactive sports

  const indexNo = caller.indexNo;
  const studentRef = adminDb.doc(`students/${indexNo}`);
  const regRef = adminDb.doc(`registrations/${indexNo}_${sportId}`);

  return adminDb.runTransaction(async (tx) => {
    const [student, reg] = await Promise.all([tx.get(studentRef), tx.get(regRef)]);
    if (!student.exists || student.get("status") !== "active") {
      throw Errors.forbidden();
    }
    if (reg.exists && reg.get("status") !== "cancelled") {
      throw Errors.conflict("ALREADY_REGISTERED", "You are already registered for this sport");
    }

    const rawFaculty = student.get("faculty");
    const faculty =
      typeof rawFaculty === "string" && rawFaculty.trim() ? rawFaculty.trim() : null;
    const rawGender = student.get("gender");
    const gender: Gender | null =
      typeof rawGender === "string" && (GENDERS as readonly string[]).includes(rawGender)
        ? (rawGender as Gender)
        : null;

    tx.set(regRef, {
      indexNo,
      sportId,
      studentUid: caller.uid,
      status: "active",
      fullName: String(student.get("fullName") ?? ""),
      faculty,
      gender,
      universityEmail: String(student.get("universityEmail") ?? ""),
      phone: String(student.get("phone") ?? ""),
      registeredAt: FieldValue.serverTimestamp(),
      cancelledAt: null,
    });

    return { regId: regRef.id, status: "active" as const };
  });
}

/**
 * Cancels the signed-in student's own registration. Idempotent: cancelling twice returns 200.
 */
export async function cancelRegistration(
  caller: Caller,
  sportId: string
): Promise<{ regId: string; status: "cancelled" }> {
  if (!caller.indexNo) {
    throw Errors.forbidden();
  }

  const regRef = adminDb.doc(`registrations/${caller.indexNo}_${sportId}`);
  const snap = await regRef.get();
  if (!snap.exists || snap.get("studentUid") !== caller.uid) {
    throw Errors.notFound("Registration");
  }

  if (snap.get("status") === "cancelled") {
    return { regId: regRef.id, status: "cancelled" };
  }

  await regRef.update({
    status: "cancelled",
    cancelledAt: FieldValue.serverTimestamp(),
  });

  return { regId: regRef.id, status: "cancelled" };
}

/**
 * Lists the signed-in student's registrations joined with sport display names.
 */
export async function listMine(caller: Caller): Promise<StudentRegistrationItem[]> {
  if (!caller.indexNo) {
    throw Errors.forbidden();
  }

  const snap = await adminDb
    .collection("registrations")
    .where("indexNo", "==", caller.indexNo)
    .get();

  const ownDocs = snap.docs.filter((doc) => doc.get("studentUid") === caller.uid);
  const uniqueSportIds = [...new Set(ownDocs.map((doc) => String(doc.get("sportId") ?? "")))].filter(
    Boolean
  );

  const sportNames = new Map<string, string>();
  await Promise.all(
    uniqueSportIds.map(async (sportId) => {
      const sportSnap = await adminDb.doc(`sports/${sportId}`).get();
      const name = sportSnap.exists ? sportSnap.get("name") : undefined;
      sportNames.set(sportId, typeof name === "string" && name ? name : sportId);
    })
  );

  const items: StudentRegistrationItem[] = ownDocs.map((doc) => {
    const sportId = String(doc.get("sportId") ?? "");
    const rawStatus = doc.get("status");
    const status: RegistrationStatus =
      rawStatus === "waitlisted" || rawStatus === "cancelled" ? rawStatus : "active";

    return {
      regId: doc.id,
      sportId,
      sportName: sportNames.get(sportId) ?? sportId,
      status,
      registeredAt: toIsoString(doc.get("registeredAt")),
      cancelledAt: toIsoString(doc.get("cancelledAt")),
    };
  });

  items.sort((a, b) => {
    const msA = a.registeredAt ? Date.parse(a.registeredAt) : 0;
    const msB = b.registeredAt ? Date.parse(b.registeredAt) : 0;
    return msB - msA;
  });

  return items;
}

/**
 * Cross-member export (§9): active registration counts via parallel Firestore `count()` queries.
 */
export async function countActiveBySport(sportIds: string[]): Promise<Record<string, number>> {
  const entries = await Promise.all(
    sportIds.map(async (sportId) => {
      const agg = await adminDb
        .collection("registrations")
        .where("sportId", "==", sportId)
        .where("status", "==", "active")
        .count()
        .get();
      const count = agg.data().count;
      return [sportId, typeof count === "number" ? count : 0] as const;
    })
  );
  return Object.fromEntries(entries);
}

/**
 * Cross-member export (§9): deletes registration documents for a sport in batches
 * up to `deadlineMs`, supporting resumable delete cascades.
 */
export async function deleteRegistrationsBySportBounded(
  sportId: string,
  deadlineMs: number,
  batchSize = 400
): Promise<{ deleted: number; complete: boolean }> {
  let deleted = 0;
  while (Date.now() < deadlineMs) {
    const snap = await adminDb
      .collection("registrations")
      .where("sportId", "==", sportId)
      .limit(batchSize)
      .get();

    if (snap.empty) {
      return { deleted, complete: true };
    }

    const batch = adminDb.batch();
    for (const doc of snap.docs) {
      batch.delete(doc.ref);
    }
    await batch.commit();
    deleted += snap.docs.length;

    if (snap.docs.length < batchSize) {
      return { deleted, complete: true };
    }
  }
  return { deleted, complete: false };
}

/**
 * Cross-member export (§9): deletes all registration documents for a sport in batches.
 */
export async function deleteRegistrationsBySport(
  sportId: string,
  batchSize = 400
): Promise<number> {
  const result = await deleteRegistrationsBySportBounded(
    sportId,
    Number.POSITIVE_INFINITY,
    batchSize
  );
  return result.deleted;
}

/**
 * Reads `students/{indexNo}` (`gender`, `faculty`, `otherEmail`) for an active registration,
 * syncs `gender` and `faculty` onto `registrations/{indexNo}_{sportId}` if missing or different,
 * and returns only `{ gender, faculty, otherEmail }`.
 */
export async function syncRegistrationGender(
  sportId: string,
  indexNo: string
): Promise<{ gender: Gender | null; faculty: Faculty | null; otherEmail: string | null }> {
  const regRef = adminDb.doc(`registrations/${indexNo}_${sportId}`);
  const studentRef = adminDb.doc(`students/${indexNo}`);
  const [regSnap, studentSnap] = await Promise.all([regRef.get(), studentRef.get()]);

  if (!regSnap.exists || regSnap.get("status") !== "active") {
    throw Errors.notFound("Active registration");
  }

  const rawGender = studentSnap.exists ? studentSnap.get("gender") : null;
  const gender: Gender | null =
    typeof rawGender === "string" && (GENDERS as readonly string[]).includes(rawGender)
      ? (rawGender as Gender)
      : null;

  const rawFaculty = studentSnap.exists ? studentSnap.get("faculty") : null;
  const trimmedFaculty = typeof rawFaculty === "string" ? rawFaculty.trim() : "";
  const faculty: Faculty | null = (SUSL_FACULTIES as readonly string[]).includes(trimmedFaculty)
    ? (trimmedFaculty as Faculty)
    : null;

  const rawOtherEmail = studentSnap.exists ? studentSnap.get("otherEmail") : null;
  const otherEmail =
    typeof rawOtherEmail === "string" && rawOtherEmail.trim()
      ? rawOtherEmail.trim().toLowerCase()
      : null;

  const regPatch: Record<string, unknown> = {};
  if (gender !== null && regSnap.get("gender") !== gender) {
    regPatch.gender = gender;
  }
  if (faculty !== null && regSnap.get("faculty") !== faculty) {
    regPatch.faculty = faculty;
  }
  if (Object.keys(regPatch).length > 0) {
    await regRef.update(regPatch);
  }

  return { gender, faculty, otherEmail };
}
