import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase/client";
import { GENDERS, type Gender } from "@/lib/contracts/auth";
import {
  DEFAULT_ROSTERS,
  ROSTER_GENDERS,
  rosterInputSchema,
  rosterMemberInputSchema,
  rosterMemberUpdateSchema,
  rosterSlugSchema,
  rosterUpdateSchema,
  TEAM_ROLES,
  toRosterMemberRecord,
  toRosterRecord,
  type RosterGender,
  type RosterInput,
  type RosterMemberInput,
  type RosterMemberRecord,
  type RosterMemberUpdate,
  type RosterRecord,
  type RosterUpdate,
} from "@/lib/contracts/roster";
import { sportSlugSchema } from "@/lib/contracts/sports";

const ROLE_ORDER = new Map<string, number>(TEAM_ROLES.map((r, i) => [r, i]));

function requireSignedInUser() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("Sign in required.");
  }
  return user;
}

function toRosterGender(value: unknown): RosterGender {
  return typeof value === "string" && (ROSTER_GENDERS as readonly string[]).includes(value)
    ? (value as RosterGender)
    : "Mixed";
}

function isGenderCompatibleWithRoster(
  memberGender: Gender | null,
  rosterGender: RosterGender
): boolean {
  if (rosterGender === "Mixed") return true;
  if (memberGender === null) return true;
  return memberGender === rosterGender;
}

function sortRosters(rosters: RosterRecord[]): RosterRecord[] {
  return [...rosters].sort(
    (a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name)
  );
}

/**
 * Lists all rosters for a sport (active and inactive), sorted by `displayOrder` then `name`.
 */
export async function listRosters(sportId: string): Promise<RosterRecord[]> {
  const slug = sportSlugSchema.parse(sportId);
  const snap = await getDocs(collection(db, `sports/${slug}/rosters`));
  return sortRosters(
    snap.docs.map((d) => toRosterRecord(d.id, (d.data() ?? {}) as Record<string, unknown>))
  );
}

/**
 * Ensures a sport has its default `male` and `female` rosters created.
 * Safe to call repeatedly — only writes default docs when the sport has zero rosters yet.
 */
export async function ensureDefaultRosters(sportId: string): Promise<RosterRecord[]> {
  const slug = sportSlugSchema.parse(sportId);
  const existing = await listRosters(slug);
  if (existing.length > 0) {
    return existing;
  }

  const user = requireSignedInUser();
  const batch = writeBatch(db);
  for (const roster of DEFAULT_ROSTERS) {
    batch.set(doc(db, `sports/${slug}/rosters`, roster.id), {
      ...roster,
      createdBy: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();

  return listRosters(slug);
}

/**
 * Creates a new roster (e.g. `male-a`, `female-b`, `mixed-doubles`) under `sports/{sportId}/rosters`.
 */
export async function createRoster(sportId: string, input: RosterInput): Promise<RosterRecord> {
  const user = requireSignedInUser();
  const slug = sportSlugSchema.parse(sportId);
  const parsed = rosterInputSchema.parse(input);
  const ref = doc(db, `sports/${slug}/rosters`, parsed.id);

  const existing = await getDoc(ref);
  if (existing.exists()) {
    throw new Error(`A roster with ID "${parsed.id}" already exists for this sport.`);
  }

  await setDoc(ref, {
    ...parsed,
    createdBy: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  const snap = await getDoc(ref);
  return toRosterRecord(snap.id, (snap.data() ?? {}) as Record<string, unknown>);
}

/**
 * Updates an existing roster's metadata, order, gender eligibility, or status.
 * Blocks narrowing gender eligibility if existing members in that roster would conflict.
 */
export async function updateRoster(
  sportId: string,
  rosterId: string,
  patch: RosterUpdate
): Promise<RosterRecord> {
  requireSignedInUser();
  const slug = sportSlugSchema.parse(sportId);
  const parsedRosterId = rosterSlugSchema.parse(rosterId);
  const parsed = rosterUpdateSchema.parse(patch);

  if (parsed.gender === "Male" || parsed.gender === "Female") {
    const teamSnap = await getDocs(
      query(collection(db, `sports/${slug}/team`), where("rosterId", "==", parsedRosterId))
    );
    const conflict = teamSnap.docs.find((d) => {
      const g = d.data()?.gender;
      return (
        typeof g === "string" &&
        (GENDERS as readonly string[]).includes(g) &&
        g !== parsed.gender
      );
    });
    if (conflict) {
      throw new Error(
        `Cannot change roster eligibility to ${parsed.gender} because one or more assigned members have a different gender. Reassign those members first.`
      );
    }
  }

  const ref = doc(db, `sports/${slug}/rosters`, parsedRosterId);
  await updateDoc(ref, {
    ...parsed,
    updatedAt: serverTimestamp(),
  });

  const snap = await getDoc(ref);
  if (!snap.exists()) {
    throw new Error("Roster not found.");
  }
  return toRosterRecord(snap.id, (snap.data() ?? {}) as Record<string, unknown>);
}

/**
 * Deletes a roster only when no active team members are assigned to it.
 */
export async function deleteRoster(sportId: string, rosterId: string): Promise<void> {
  requireSignedInUser();
  const slug = sportSlugSchema.parse(sportId);
  const parsedRosterId = rosterSlugSchema.parse(rosterId);

  const teamSnap = await getDocs(
    query(collection(db, `sports/${slug}/team`), where("rosterId", "==", parsedRosterId))
  );
  const hasActiveMember = teamSnap.docs.some((d) => d.data()?.status === "active");
  if (hasActiveMember) {
    throw new Error(
      "Cannot delete this roster while active team members are assigned to it. Reassign or deactivate its members first, or set the roster to inactive."
    );
  }

  await deleteDoc(doc(db, `sports/${slug}/rosters`, parsedRosterId));
}

/**
 * Reads `sports/{sportId}/team` and admin-only `sports/{sportId}/teamPrivate` in parallel
 * and merges private `contactNumber` values by member ID.
 */
export async function listRoster(sportId: string): Promise<RosterMemberRecord[]> {
  const slug = sportSlugSchema.parse(sportId);
  const [teamSnap, privateSnap] = await Promise.all([
    getDocs(collection(db, `sports/${slug}/team`)),
    getDocs(collection(db, `sports/${slug}/teamPrivate`)),
  ]);

  const privateMap = new Map<string, Record<string, unknown>>();
  for (const d of privateSnap.docs) {
    privateMap.set(d.id, (d.data() ?? {}) as Record<string, unknown>);
  }

  const members = teamSnap.docs.map((d) =>
    toRosterMemberRecord(
      d.id,
      (d.data() ?? {}) as Record<string, unknown>,
      privateMap.get(d.id)
    )
  );

  members.sort((a, b) => {
    const roleDiff = (ROLE_ORDER.get(a.role) ?? 99) - (ROLE_ORDER.get(b.role) ?? 99);
    if (roleDiff !== 0) return roleDiff;
    return a.fullName.localeCompare(b.fullName);
  });

  return members;
}

/**
 * Atomically writes the public `team` doc and private `teamPrivate` companion doc in one batch.
 */
export async function addMember(
  sportId: string,
  input: RosterMemberInput
): Promise<RosterMemberRecord> {
  const user = requireSignedInUser();
  const slug = sportSlugSchema.parse(sportId);
  const parsed = rosterMemberInputSchema.parse(input);
  const { contactNumber, joinDate, ...publicFields } = parsed;

  // Verify the target roster exists and matches the member's gender (or is Mixed).
  const [rosterSnap, regSnap] = await Promise.all([
    getDoc(doc(db, `sports/${slug}/rosters`, parsed.rosterId)),
    getDoc(doc(db, "registrations", `${parsed.linkedIndexNo}_${slug}`)),
  ]);

  if (!rosterSnap.exists()) {
    throw new Error("Selected roster was not found.");
  }
  const rosterName = String(rosterSnap.data()?.name ?? parsed.rosterId);
  const rosterGender = toRosterGender(rosterSnap.data()?.gender);
  if (!isGenderCompatibleWithRoster(parsed.gender, rosterGender)) {
    throw new Error(
      `Selected student (${parsed.gender}) cannot be added to ${rosterName} (${rosterGender}).`
    );
  }

  // Verify the student has an active registration for this sport.
  if (!regSnap.exists() || regSnap.data()?.status !== "active") {
    throw new Error(
      "Only students with an active registration for this sport can be added to the team roster."
    );
  }

  // If the registration has a gender, the roster member's gender must match it.
  const rawRegGender = regSnap.data()?.gender;
  const regGender: Gender | null =
    typeof rawRegGender === "string" && (GENDERS as readonly string[]).includes(rawRegGender)
      ? (rawRegGender as Gender)
      : null;
  if (regGender !== null && regGender !== parsed.gender) {
    throw new Error(
      `Selected student is registered as ${regGender} and cannot be added to the ${parsed.gender} roster.`
    );
  }

  // Prevent adding the same registered student twice to the SAME roster.
  // A student may belong to multiple distinct rosters (e.g. Men's Team + Mixed Doubles).
  const dupSnap = await getDocs(
    query(
      collection(db, `sports/${slug}/team`),
      where("linkedIndexNo", "==", parsed.linkedIndexNo)
    )
  );
  const alreadyInRoster = dupSnap.docs.some((d) => {
    const existingRosterId = d.data()?.rosterId;
    return existingRosterId === parsed.rosterId;
  });
  if (alreadyInRoster) {
    throw new Error(`This student is already in ${rosterName}.`);
  }

  const teamRef = doc(collection(db, `sports/${slug}/team`));
  const privateRef = doc(db, `sports/${slug}/teamPrivate`, teamRef.id);
  const parsedJoinDate = joinDate ? new Date(joinDate) : new Date();
  const joinTimestamp = Number.isNaN(parsedJoinDate.getTime())
    ? Timestamp.now()
    : Timestamp.fromDate(parsedJoinDate);

  const batch = writeBatch(db);
  batch.set(teamRef, {
    ...publicFields,
    publicContactEmail:
      publicFields.role === "Captain" ? (publicFields.publicContactEmail ?? null) : null,
    joinDate: joinTimestamp,
    addedBy: user.uid,
  });
  batch.set(privateRef, {
    contactNumber: contactNumber ?? null,
    updatedAt: serverTimestamp(),
  });
  await batch.commit();

  const [teamDoc, privateDoc] = await Promise.all([getDoc(teamRef), getDoc(privateRef)]);
  return toRosterMemberRecord(
    teamRef.id,
    (teamDoc.data() ?? {}) as Record<string, unknown>,
    (privateDoc.data() ?? {}) as Record<string, unknown>
  );
}

/**
 * Atomically updates public `team` fields and/or private `teamPrivate.contactNumber` in one batch.
 */
export async function updateMember(
  sportId: string,
  memberId: string,
  patch: RosterMemberUpdate
): Promise<RosterMemberRecord> {
  requireSignedInUser();
  const slug = sportSlugSchema.parse(sportId);
  const parsed = rosterMemberUpdateSchema.parse(patch);
  const { contactNumber, ...publicPatch } = parsed;

  const teamRef = doc(db, `sports/${slug}/team`, memberId);
  const privateRef = doc(db, `sports/${slug}/teamPrivate`, memberId);

  if (publicPatch.rosterId !== undefined) {
    const [rosterSnap, existingSnap] = await Promise.all([
      getDoc(doc(db, `sports/${slug}/rosters`, publicPatch.rosterId)),
      getDoc(teamRef),
    ]);
    if (!rosterSnap.exists()) {
      throw new Error("Selected roster was not found.");
    }
    const existingData = existingSnap.data() ?? {};
    const rosterName = String(rosterSnap.data()?.name ?? publicPatch.rosterId);
    const rosterGender = toRosterGender(rosterSnap.data()?.gender);

    const rawEffectiveGender = publicPatch.gender ?? existingData.gender;
    const effectiveGender: Gender | null =
      typeof rawEffectiveGender === "string" &&
      (GENDERS as readonly string[]).includes(rawEffectiveGender)
        ? (rawEffectiveGender as Gender)
        : null;

    if (!isGenderCompatibleWithRoster(effectiveGender, rosterGender)) {
      throw new Error(
        `This member (${effectiveGender}) cannot be moved to ${rosterName} (${rosterGender}).`
      );
    }

    const effectiveIndexNo =
      typeof (publicPatch.linkedIndexNo ?? existingData.linkedIndexNo) === "string"
        ? String(publicPatch.linkedIndexNo ?? existingData.linkedIndexNo).trim().toUpperCase()
        : "";
    if (effectiveIndexNo && existingData.rosterId !== publicPatch.rosterId) {
      const dupSnap = await getDocs(
        query(
          collection(db, `sports/${slug}/team`),
          where("linkedIndexNo", "==", effectiveIndexNo)
        )
      );
      const duplicateInTarget = dupSnap.docs.some(
        (d) => d.id !== memberId && d.data()?.rosterId === publicPatch.rosterId
      );
      if (duplicateInTarget) {
        throw new Error(`This student is already in ${rosterName}.`);
      }
    }
  }

  const batch = writeBatch(db);
  if (Object.keys(publicPatch).length > 0) {
    const normalizedPublic: Record<string, unknown> = { ...publicPatch };
    if ("publicContactEmail" in normalizedPublic && normalizedPublic.publicContactEmail === "") {
      normalizedPublic.publicContactEmail = null;
    }
    if ("linkedIndexNo" in normalizedPublic && normalizedPublic.linkedIndexNo === "") {
      normalizedPublic.linkedIndexNo = null;
    }
    if (normalizedPublic.role && normalizedPublic.role !== "Captain") {
      normalizedPublic.publicContactEmail = null;
    }
    batch.update(teamRef, normalizedPublic);
  }
  if (contactNumber !== undefined) {
    batch.set(
      privateRef,
      {
        contactNumber: contactNumber || null,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  }
  await batch.commit();

  const [teamDoc, privateDoc] = await Promise.all([getDoc(teamRef), getDoc(privateRef)]);
  return toRosterMemberRecord(
    memberId,
    (teamDoc.data() ?? {}) as Record<string, unknown>,
    (privateDoc.data() ?? {}) as Record<string, unknown>
  );
}

/**
 * Atomically removes both `team/{memberId}` and `teamPrivate/{memberId}` in one batch.
 */
export async function removeMember(sportId: string, memberId: string): Promise<void> {
  requireSignedInUser();
  const slug = sportSlugSchema.parse(sportId);
  const batch = writeBatch(db);
  batch.delete(doc(db, `sports/${slug}/team`, memberId));
  batch.delete(doc(db, `sports/${slug}/teamPrivate`, memberId));
  await batch.commit();
}
