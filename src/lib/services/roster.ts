import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "@/lib/firebase/client";
import { GENDERS, type Gender } from "@/lib/contracts/auth";
import {
  rosterMemberInputSchema,
  rosterMemberUpdateSchema,
  TEAM_ROLES,
  toRosterMemberRecord,
  type RosterMemberInput,
  type RosterMemberRecord,
  type RosterMemberUpdate,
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

  // Verify the student has an active registration for this sport.
  const regSnap = await getDoc(doc(db, "registrations", `${parsed.linkedIndexNo}_${slug}`));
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
      `Selected student is registered as ${regGender} and cannot be added to the ${parsed.gender} team.`
    );
  }

  // Prevent adding the same registered student twice.
  const dupSnap = await getDocs(
    query(
      collection(db, `sports/${slug}/team`),
      where("linkedIndexNo", "==", parsed.linkedIndexNo),
      limit(1)
    )
  );
  if (!dupSnap.empty) {
    throw new Error("This student is already on the team roster.");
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

  const batch = writeBatch(db);
  if (Object.keys(publicPatch).length > 0) {
    const normalizedPublic: Record<string, unknown> = { ...publicPatch };
    if ("publicContactEmail" in normalizedPublic && normalizedPublic.publicContactEmail === "") {
      normalizedPublic.publicContactEmail = null;
    }
    if ("linkedIndexNo" in normalizedPublic && normalizedPublic.linkedIndexNo === "") {
      normalizedPublic.linkedIndexNo = null;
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
