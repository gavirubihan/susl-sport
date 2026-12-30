import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
} from "firebase/auth";
import {
  doc,
  getDoc,
  serverTimestamp,
  Timestamp,
  updateDoc,
  type DocumentData,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase/client";
import {
  passwordSchema,
  studentProfilePatchSchema,
  type EmergencyContact,
  type Gender,
  type StudentProfile,
  type StudentProfilePatch,
  type StudentStatus,
} from "@/lib/contracts/auth";

function toIso(value: unknown): string | null {
  if (!value) return null;
  if (typeof value === "string") return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object" && "toDate" in value && typeof value.toDate === "function") {
    return (value.toDate() as Date).toISOString();
  }
  return null;
}

function mapStudentDoc(indexNo: string, data: DocumentData): StudentProfile {
  const dobIso = toIso(data.dob);
  const emergency = data.emergencyContact as EmergencyContact | null | undefined;
  return {
    indexNo,
    uid: String(data.uid ?? ""),
    fullName: String(data.fullName ?? ""),
    dob: dobIso ? dobIso.slice(0, 10) : null,
    gender: (data.gender === "Female" ? "Female" : "Male") as Gender,
    universityEmail: String(data.universityEmail ?? ""),
    otherEmail: typeof data.otherEmail === "string" ? data.otherEmail : null,
    phone: String(data.phone ?? ""),
    faculty: typeof data.faculty === "string" ? data.faculty : null,
    department: typeof data.department === "string" ? data.department : null,
    academicYear: typeof data.academicYear === "string" ? data.academicYear : null,
    enrollmentYear: typeof data.enrollmentYear === "number" ? data.enrollmentYear : null,
    emergencyContact: emergency
      ? {
          name: emergency.name ?? null,
          relationship: emergency.relationship ?? null,
          phone: emergency.phone ?? null,
        }
      : null,
    photoURL: typeof data.photoURL === "string" ? data.photoURL : null,
    emailVerified: Boolean(data.emailVerified),
    status: (data.status ?? "pending_verification") as StudentStatus,
    createdAt: toIso(data.createdAt),
    updatedAt: toIso(data.updatedAt),
  };
}

async function requireCurrentIndexNo(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sign in required.");
  }
  const tokenResult = await user.getIdTokenResult();
  const indexNo = tokenResult.claims.indexNo;
  if (typeof indexNo !== "string" || !indexNo) {
    throw new Error("Student profile is not available for this account.");
  }
  return indexNo;
}

export async function getMyProfile(): Promise<StudentProfile> {
  const indexNo = await requireCurrentIndexNo();
  const snap = await getDoc(doc(db, "students", indexNo));
  if (!snap.exists()) {
    throw new Error("Student profile not found.");
  }
  return mapStudentDoc(snap.id, snap.data());
}

export async function updateMyProfile(patch: StudentProfilePatch): Promise<StudentProfile> {
  const indexNo = await requireCurrentIndexNo();
  const parsed = studentProfilePatchSchema.parse(patch);

  const payload: Record<string, unknown> = {
    ...parsed,
    updatedAt: serverTimestamp(),
  };

  if (parsed.dob !== undefined) {
    payload.dob = Timestamp.fromDate(new Date(`${parsed.dob}T00:00:00.000Z`));
  }

  await updateDoc(doc(db, "students", indexNo), payload);
  return getMyProfile();
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  passwordSchema.parse(newPassword);

  const user = auth.currentUser;
  if (!user || !user.email) {
    throw new Error("Sign in required.");
  }

  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}
