import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
  type QueryConstraint,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase/client";
import {
  formatRegistrationsCsv,
  listRegistrationsFilterSchema,
  syncRegistrationGenderSchema,
  toRegistrationRecord,
  updateRegistrationStatusSchema,
  type ListRegistrationsFilter,
  type PaginatedRegistrations,
  type RegistrationRecord,
  type RegistrationStatus,
  type StudentRegistrationItem,
} from "@/lib/contracts/registrations";
import type { Faculty, Gender } from "@/lib/contracts/auth";
import { sportSlugSchema } from "@/lib/contracts/sports";

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}

async function getBearerToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sign in required.");
  }
  return user.getIdToken();
}

async function authedApi<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = await getBearerToken();
  const res = await fetch(url, {
    ...init,
    headers: {
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
  const json = (await res.json().catch(() => null)) as ApiEnvelope<T> | null;
  if (!res.ok || !json?.ok || json.data === undefined) {
    throw new Error(json?.error?.message ?? "Request failed.");
  }
  return json.data;
}

/**
 * Student-side API calls (`GET`, `POST`, `PATCH /api/registrations`).
 */
export async function listMyRegistrations(): Promise<StudentRegistrationItem[]> {
  return authedApi<StudentRegistrationItem[]>("/api/registrations", { method: "GET" });
}

export async function registerForSport(
  sportId: string
): Promise<{ regId: string; status: "active" }> {
  const slug = sportSlugSchema.parse(sportId);
  return authedApi<{ regId: string; status: "active" }>("/api/registrations", {
    method: "POST",
    body: JSON.stringify({ sportId: slug }),
  });
}

export async function cancelMyRegistration(
  sportId: string
): Promise<{ regId: string; status: "cancelled" }> {
  const slug = sportSlugSchema.parse(sportId);
  return authedApi<{ regId: string; status: "cancelled" }>("/api/registrations", {
    method: "PATCH",
    body: JSON.stringify({ sportId: slug, action: "cancel" }),
  });
}

function isIndexPrefix(search: string): boolean {
  return /^\d{2}[A-Za-z0-9]*$/.test(search);
}

async function runRegistrationQuery(
  filter: ListRegistrationsFilter
): Promise<PaginatedRegistrations> {
  const constraints: QueryConstraint[] = [];

  if (filter.sportId) {
    constraints.push(where("sportId", "==", filter.sportId));
  }
  if (filter.status) {
    constraints.push(where("status", "==", filter.status));
  }

  const trimmedSearch = filter.search?.trim() ?? "";
  const usePrefixQuery = Boolean(trimmedSearch && isIndexPrefix(trimmedSearch));

  if (usePrefixQuery) {
    const prefix = trimmedSearch.toUpperCase();
    constraints.push(where("indexNo", ">=", prefix));
    constraints.push(where("indexNo", "<", `${prefix}\uf8ff`));
    constraints.push(orderBy("indexNo", "asc"));
  } else {
    constraints.push(orderBy("registeredAt", "desc"));
  }

  if (filter.cursor) {
    const cursorSnap = await getDoc(doc(db, "registrations", filter.cursor));
    if (cursorSnap.exists()) {
      constraints.push(startAfter(cursorSnap));
    }
  }

  constraints.push(limit(filter.pageSize + 1));

  const snap = await getDocs(query(collection(db, "registrations"), ...constraints));
  const hasMore = snap.docs.length > filter.pageSize;
  const pageDocs = hasMore ? snap.docs.slice(0, filter.pageSize) : snap.docs;

  let items = pageDocs.map((d) =>
    toRegistrationRecord(d.id, (d.data() ?? {}) as Record<string, unknown>)
  );

  // For non-index searches, filter name/email/indexNo client-side on the returned page.
  if (trimmedSearch && !usePrefixQuery) {
    const needle = trimmedSearch.toLowerCase();
    items = items.filter(
      (row) =>
        row.fullName.toLowerCase().includes(needle) ||
        row.universityEmail.toLowerCase().includes(needle) ||
        row.indexNo.toLowerCase().includes(needle) ||
        (row.faculty ?? "").toLowerCase().includes(needle)
    );
  }

  return {
    items,
    nextCursor: hasMore ? (pageDocs[pageDocs.length - 1]?.id ?? null) : null,
  };
}

/**
 * Sport Admin direct-SDK query. Always constrains `sportId` so Firestore security rules
 * can prove the caller is authorized to read every document in the result set.
 */
export async function listSportRegistrations(
  sportId: string,
  opts: Omit<Partial<ListRegistrationsFilter>, "sportId"> = {}
): Promise<PaginatedRegistrations> {
  const filter = listRegistrationsFilterSchema.parse({
    ...opts,
    sportId,
  });
  return runRegistrationQuery(filter);
}

/**
 * Super Admin direct-SDK query across all sports.
 */
export async function listAllRegistrations(
  opts: Partial<ListRegistrationsFilter> = {}
): Promise<PaginatedRegistrations> {
  const filter = listRegistrationsFilterSchema.parse(opts);
  return runRegistrationQuery(filter);
}

/**
 * Lists all active registrations for a single sport (backed by the existing
 * composite index `registrations (sportId ASC, status ASC)`) for roster selection.
 */
export async function listActiveRegisteredStudentsForSport(
  sportId: string
): Promise<RegistrationRecord[]> {
  const slug = sportSlugSchema.parse(sportId);
  const snap = await getDocs(
    query(
      collection(db, "registrations"),
      where("sportId", "==", slug),
      where("status", "==", "active")
    )
  );

  const items = snap.docs.map((d) =>
    toRegistrationRecord(d.id, (d.data() ?? {}) as Record<string, unknown>)
  );

  items.sort(
    (a, b) => a.fullName.localeCompare(b.fullName) || a.indexNo.localeCompare(b.indexNo)
  );

  return items;
}

/**
 * Admin direct-SDK status update (rules restrict writes to `status` and `cancelledAt`).
 */
export async function setRegistrationStatus(
  regId: string,
  status: RegistrationStatus
): Promise<void> {
  const parsed = updateRegistrationStatusSchema.parse({ status });
  await updateDoc(doc(db, "registrations", regId), {
    status: parsed.status,
    cancelledAt: parsed.status === "cancelled" ? serverTimestamp() : null,
  });
}

export function exportRegistrationsCsv(rows: RegistrationRecord[]): string {
  return formatRegistrationsCsv(rows);
}

/**
 * Resolves a registered student's `gender`, `faculty`, and `otherEmail` from `students/{indexNo}`
 * via the admin server route (and syncs `gender`/`faculty` onto `registrations/{indexNo}_{sportId}`).
 */
export async function syncRegistrationGender(
  sportId: string,
  indexNo: string
): Promise<{ gender: Gender | null; faculty: Faculty | null; otherEmail: string | null }> {
  const parsed = syncRegistrationGenderSchema.parse({ sportId, indexNo });
  return authedApi<{ gender: Gender | null; faculty: Faculty | null; otherEmail: string | null }>(
    "/api/registrations/gender",
    {
      method: "POST",
      body: JSON.stringify(parsed),
    }
  );
}
