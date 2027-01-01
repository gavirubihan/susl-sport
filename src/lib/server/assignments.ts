import "server-only";
import { FieldValue } from "firebase-admin/firestore";
import { adminAuth, adminDb } from "./firebaseAdmin";
import type { Caller } from "./auth";
import { syncSportIds } from "./claims";
import { logActivityServer } from "./activity";
import { ApiError, Errors } from "@/lib/api/errors";
import {
  toAdminAssignmentRecord,
  type AdminAssignmentRecord,
} from "@/lib/contracts/assignments";

/**
 * Grants Sport Admin scope over `sportId` to an active student account (§6.4).
 * Uses composite doc ID `{indexNo}_{sportId}` inside a transaction to prevent duplicates.
 */
export async function assignSportAdmin(
  actor: Caller,
  indexNo: string,
  sportId: string,
  ipAddress: string | null = null
): Promise<{ assignment: AdminAssignmentRecord; claimsRefreshRequired: true }> {
  const studentRef = adminDb.doc(`students/${indexNo}`);
  const sportRef = adminDb.doc(`sports/${sportId}`);
  const regRef = adminDb.doc(`registrations/${indexNo}_${sportId}`);
  const assignmentRef = adminDb.doc(`adminAssignments/${indexNo}_${sportId}`);

  const [studentSnap, sportSnap] = await Promise.all([studentRef.get(), sportRef.get()]);
  if (!studentSnap.exists) {
    throw Errors.notFound("Student");
  }
  if (studentSnap.get("status") !== "active") {
    throw Errors.forbidden("Only active student accounts can be assigned as Sport Admins");
  }
  if (!sportSnap.exists) {
    throw Errors.notFound("Sport");
  }

  const studentUid = String(studentSnap.get("uid") ?? "");
  const adminName = String(studentSnap.get("fullName") ?? indexNo);
  const sportName = String(sportSnap.get("name") ?? sportId);

  let previousStatus: string | null = null;
  await adminDb.runTransaction(async (tx) => {
    const [regSnap, existing] = await Promise.all([tx.get(regRef), tx.get(assignmentRef)]);
    const regStudentUid = regSnap.exists ? String(regSnap.get("studentUid") ?? "") : "";
    if (
      !regSnap.exists ||
      regSnap.get("status") !== "active" ||
      (studentUid && regStudentUid && regStudentUid !== studentUid)
    ) {
      throw new ApiError(
        400,
        "NOT_REGISTERED_FOR_SPORT",
        `Student must have an active registration for ${sportName} before being assigned as a Sport Admin.`
      );
    }
    if (existing.exists && existing.get("status") === "active") {
      throw Errors.conflict("ASSIGNMENT_EXISTS", "This student is already an admin for this sport");
    }
    previousStatus = existing.exists ? String(existing.get("status") ?? "revoked") : null;

    tx.set(assignmentRef, {
      indexNo,
      studentUid,
      adminName,
      sportId,
      sportName,
      assignedBy: actor.uid,
      status: "active",
      assignedAt: FieldValue.serverTimestamp(),
      revokedAt: null,
    });
  });

  let actorName = "Super Admin";
  if (actor.role !== "superAdmin") {
    if (actor.indexNo) {
      const actorSnap = await adminDb.doc(`students/${actor.indexNo}`).get();
      const rawName = actorSnap.exists ? String(actorSnap.get("fullName") ?? "").trim() : "";
      actorName = rawName || actor.indexNo;
    } else {
      actorName = "Sport Admin";
    }
  }

  await syncSportIds(indexNo);
  await logActivityServer({
    actorUid: actor.uid,
    actorName,
    action: "assignment.grant",
    sportId,
    targetId: assignmentRef.id,
    previousValue: previousStatus ? { status: previousStatus } : null,
    newValue: { status: "active", indexNo, sportId },
    ipAddress,
  });

  const saved = await assignmentRef.get();
  return {
    assignment: toAdminAssignmentRecord(
      assignmentRef.id,
      (saved.data() ?? {}) as Record<string, unknown>
    ),
    claimsRefreshRequired: true,
  };
}

/**
 * Revokes Sport Admin scope idempotently, resyncs custom claims, and revokes refresh tokens (§6.4).
 * Write access ends immediately because Firestore rules check the live assignment document.
 */
export async function revokeSportAdmin(
  actor: Caller,
  indexNo: string,
  sportId: string,
  ipAddress: string | null = null
): Promise<{ revoked: true; indexNo: string; sportId: string }> {
  const assignmentRef = adminDb.doc(`adminAssignments/${indexNo}_${sportId}`);
  const snap = await assignmentRef.get();

  let studentUid: string | null = null;
  let wasActive = false;

  if (snap.exists) {
    studentUid = String(snap.get("studentUid") ?? "") || null;
    wasActive = snap.get("status") === "active";
    if (wasActive) {
      await assignmentRef.update({
        status: "revoked",
        revokedAt: FieldValue.serverTimestamp(),
      });
    }
  }

  const studentSnap = await adminDb.doc(`students/${indexNo}`).get();
  if (studentSnap.exists) {
    if (!studentUid) {
      studentUid = String(studentSnap.get("uid") ?? "") || null;
    }
    await syncSportIds(indexNo);
  }

  if (studentUid) {
    await adminAuth.revokeRefreshTokens(studentUid);
  }

  if (wasActive) {
    await logActivityServer({
      actorUid: actor.uid,
      actorName: "Super Admin",
      action: "assignment.revoke",
      sportId,
      targetId: assignmentRef.id,
      previousValue: { status: "active", indexNo, sportId },
      newValue: { status: "revoked", indexNo, sportId },
      ipAddress,
    });
  }

  return { revoked: true, indexNo, sportId };
}

/**
 * Cross-member export (§9): revokes all active `adminAssignments` for `sportId`
 * and returns the deduplicated list of affected student index numbers.
 */
export async function revokeAllForSport(sportId: string): Promise<string[]> {
  const snap = await adminDb
    .collection("adminAssignments")
    .where("sportId", "==", sportId)
    .where("status", "==", "active")
    .get();

  if (snap.empty) {
    return [];
  }

  const affected = new Set<string>();
  const batch = adminDb.batch();
  for (const doc of snap.docs) {
    const indexNo = doc.get("indexNo");
    if (typeof indexNo === "string" && indexNo) {
      affected.add(indexNo);
    }
    batch.update(doc.ref, {
      status: "revoked",
      revokedAt: FieldValue.serverTimestamp(),
    });
  }
  await batch.commit();

  return [...affected];
}
