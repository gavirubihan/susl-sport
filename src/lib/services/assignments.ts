import {
  collection,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  where,
  type QueryConstraint,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase/client";
import {
  assignAdminRequestSchema,
  revokeAdminRequestSchema,
  toAdminAssignmentRecord,
  type AdminAssignmentRecord,
  type AssignmentStatus,
  type StudentSearchHit,
} from "@/lib/contracts/assignments";
import { sportSlugSchema } from "@/lib/contracts/sports";

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

async function authedApi<T>(url: string, init: RequestInit): Promise<T> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sign in required.");
  }
  const token = await user.getIdToken();
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
  });
  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || !json?.ok || json.data === undefined) {
    throw new Error(json?.error?.message ?? "Request failed.");
  }
  return json.data;
}

export async function assignAdmin(
  indexNo: string,
  sportId: string
): Promise<{ assignment: AdminAssignmentRecord; claimsRefreshRequired: true }> {
  const body = assignAdminRequestSchema.parse({ indexNo, sportId });
  return authedApi("/api/admin-assignments", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function revokeAdmin(
  indexNo: string,
  sportId: string
): Promise<{ revoked: true; indexNo: string; sportId: string }> {
  const body = revokeAdminRequestSchema.parse({ indexNo, sportId });
  return authedApi("/api/admin-assignments", {
    method: "DELETE",
    body: JSON.stringify(body),
  });
}

export async function listAssignments(
  opts: { sportId?: string; status?: AssignmentStatus } = {}
): Promise<AdminAssignmentRecord[]> {
  const constraints: QueryConstraint[] = [];
  if (opts.sportId) {
    constraints.push(where("sportId", "==", sportSlugSchema.parse(opts.sportId)));
  }
  if (opts.status) {
    constraints.push(where("status", "==", opts.status));
  }

  const snap = await getDocs(query(collection(db, "adminAssignments"), ...constraints));
  const records = snap.docs.map((d) =>
    toAdminAssignmentRecord(d.id, (d.data() ?? {}) as Record<string, unknown>)
  );

  records.sort((a, b) => {
    const msA = a.assignedAt ? Date.parse(a.assignedAt) : 0;
    const msB = b.assignedAt ? Date.parse(b.assignedAt) : 0;
    return msB - msA;
  });

  return records;
}

/**
 * Super Admin index-number prefix search (`>=` / `< \uf8ff` on `documentId()`).
 */
export async function searchStudents(
  prefix: string,
  maxResults = 15
): Promise<StudentSearchHit[]> {
  const normalized = prefix.trim().toUpperCase();
  if (!normalized) {
    return [];
  }

  const snap = await getDocs(
    query(
      collection(db, "students"),
      where(documentId(), ">=", normalized),
      where(documentId(), "<", `${normalized}\uf8ff`),
      orderBy(documentId(), "asc"),
      limit(maxResults)
    )
  );

  return snap.docs.map((d) => {
    const data = d.data() ?? {};
    return {
      indexNo: d.id,
      uid: String(data.uid ?? ""),
      fullName: String(data.fullName ?? ""),
      faculty:
        typeof data.faculty === "string" && data.faculty.trim() ? data.faculty.trim() : null,
      universityEmail: String(data.universityEmail ?? ""),
      status: String(data.status ?? "pending_verification"),
    };
  });
}

/**
 * Lists sport slugs where the given student currently has an active registration.
 * Backed by the existing composite index `registrations (indexNo ASC, status ASC)`.
 */
export async function listStudentActiveRegisteredSportIds(indexNo: string): Promise<string[]> {
  const normalized = indexNo.trim().toUpperCase();
  if (!normalized) {
    return [];
  }

  const snap = await getDocs(
    query(
      collection(db, "registrations"),
      where("indexNo", "==", normalized),
      where("status", "==", "active")
    )
  );

  return [
    ...new Set(
      snap.docs
        .map((d) => String(d.data()?.sportId ?? ""))
        .filter(Boolean)
    ),
  ];
}
