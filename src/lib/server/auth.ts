import "server-only";
import { adminAuth, adminDb } from "./firebaseAdmin";
import { Errors } from "@/lib/api/errors";

export type Caller = {
  uid: string;
  role: "student" | "superAdmin";
  indexNo?: string;
  sportIds: string[];
};

export interface RequireUserOptions {
  role?: Caller["role"];
  checkRevoked?: boolean;
}

export async function requireUser(
  req: Request,
  opts: RequireUserOptions = {}
): Promise<Caller> {
  const header = req.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) {
    throw Errors.unauthenticated();
  }

  let decoded;
  try {
    decoded = await adminAuth.verifyIdToken(header.slice(7), opts.checkRevoked ?? false);
  } catch {
    throw Errors.unauthenticated();
  }

  const rawRole = decoded.role;
  const role: Caller["role"] | undefined =
    rawRole === "student" || rawRole === "superAdmin" ? rawRole : undefined;

  if (!role) {
    throw Errors.forbidden(); // account not verified yet or invalid role claim
  }
  if (opts.role && role !== opts.role) {
    throw Errors.forbidden();
  }

  return {
    uid: decoded.uid,
    role,
    indexNo: typeof decoded.indexNo === "string" ? decoded.indexNo : undefined,
    sportIds: Array.isArray(decoded.sportIds)
      ? decoded.sportIds.filter((id): id is string => typeof id === "string")
      : [],
  };
}

/**
 * Super Admin routes also confirm the staff record is still active in Firestore.
 */
export async function requireSuperAdmin(req: Request): Promise<Caller> {
  const caller = await requireUser(req, { role: "superAdmin", checkRevoked: true });
  const snap = await adminDb.doc(`superAdmins/${caller.uid}`).get();
  if (!snap.exists || snap.get("status") !== "active") {
    throw Errors.forbidden();
  }
  return caller;
}

/**
 * Requires a verified student whose `students/{indexNo}` document is currently `active`
 * (blocks suspended students even before their ID token expires).
 */
export async function requireActiveStudent(req: Request): Promise<Caller> {
  const caller = await requireUser(req, { role: "student", checkRevoked: true });
  if (!caller.indexNo) {
    throw Errors.forbidden();
  }
  const studentSnap = await adminDb.doc(`students/${caller.indexNo}`).get();
  if (!studentSnap.exists || studentSnap.get("status") !== "active") {
    throw Errors.forbidden();
  }
  return caller;
}

/**
 * Allows either an active Super Admin or an active student who currently holds an active
 * `adminAssignments/{indexNo}_{sportId}` record and matching `sportIds` claim.
 */
export async function requireAdminOf(req: Request, sportId: string): Promise<Caller> {
  const caller = await requireUser(req, { checkRevoked: true });

  if (caller.role === "superAdmin") {
    const snap = await adminDb.doc(`superAdmins/${caller.uid}`).get();
    if (!snap.exists || snap.get("status") !== "active") {
      throw Errors.forbidden();
    }
    return caller;
  }

  if (!caller.indexNo || !caller.sportIds.includes(sportId)) {
    throw Errors.forbidden();
  }

  const [studentSnap, assignment] = await Promise.all([
    adminDb.doc(`students/${caller.indexNo}`).get(),
    adminDb.doc(`adminAssignments/${caller.indexNo}_${sportId}`).get(),
  ]);
  if (
    !studentSnap.exists ||
    studentSnap.get("status") !== "active" ||
    !assignment.exists ||
    assignment.get("status") !== "active"
  ) {
    throw Errors.forbidden();
  }

  return caller;
}
