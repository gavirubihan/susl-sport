import {
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signOut,
  type ParsedToken,
  type User,
} from "firebase/auth";
import { auth } from "@/lib/firebase/client";
import { toSyntheticEmail, type SessionUser } from "@/lib/contracts/auth";

function toSessionUser(user: User, claims: ParsedToken): SessionUser | null {
  const role = claims.role;
  if (role !== "student" && role !== "superAdmin") {
    return null;
  }
  return {
    uid: user.uid,
    role,
    indexNo: typeof claims.indexNo === "string" ? claims.indexNo : undefined,
    sportIds: Array.isArray(claims.sportIds)
      ? claims.sportIds.filter((id): id is string => typeof id === "string")
      : [],
    displayName: user.displayName ?? null,
  };
}

export type LoginResult =
  | { ok: true; user: SessionUser }
  | { ok: false; code: "NOT_VERIFIED" | "NOT_SUPER_ADMIN" };

export async function loginWithIndex(indexNo: string, password: string): Promise<LoginResult> {
  const cred = await signInWithEmailAndPassword(auth, toSyntheticEmail(indexNo), password);
  const tokenResult = await cred.user.getIdTokenResult(true);
  const sessionUser = toSessionUser(cred.user, tokenResult.claims);

  if (!sessionUser) {
    await signOut(auth);
    return { ok: false, code: "NOT_VERIFIED" };
  }

  return { ok: true, user: sessionUser };
}

/**
 * Staff login for Super Admin accounts (uses real staff email, not synthetic student email).
 */
export async function loginWithStaffEmail(email: string, password: string): Promise<LoginResult> {
  const cred = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  const tokenResult = await cred.user.getIdTokenResult(true);
  const sessionUser = toSessionUser(cred.user, tokenResult.claims);

  if (!sessionUser || sessionUser.role !== "superAdmin") {
    await signOut(auth);
    return { ok: false, code: "NOT_SUPER_ADMIN" };
  }

  return { ok: true, user: sessionUser };
}

export async function logout(): Promise<void> {
  await signOut(auth);
}

export async function logoutAllDevices(): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    return;
  }
  const token = await user.getIdToken();
  try {
    const res = await fetch("/api/auth/logout-all", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });
    const body = (await res.json().catch(() => null)) as
      | { ok?: boolean; error?: { message?: string } }
      | null;
    if (!res.ok || !body?.ok) {
      throw new Error(body?.error?.message ?? "Failed to revoke active sessions.");
    }
  } finally {
    await signOut(auth);
  }
}

export async function refreshClaims(): Promise<SessionUser | null> {
  const user = auth.currentUser;
  if (!user) {
    return null;
  }
  const tokenResult = await user.getIdTokenResult(true);
  return toSessionUser(user, tokenResult.claims);
}

export function onSessionChange(cb: (user: SessionUser | null) => void): () => void {
  return onIdTokenChanged(auth, (user) => {
    if (!user) {
      cb(null);
      return;
    }
    user
      .getIdTokenResult()
      .then((res) => cb(toSessionUser(user, res.claims)))
      .catch(() => cb(null));
  });
}
