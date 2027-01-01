"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  logout as signOutSession,
  logoutAllDevices,
  onSessionChange,
  refreshClaims,
} from "@/lib/services/auth";
import type { SessionUser } from "@/lib/contracts/auth";

export type AuthState = {
  user: SessionUser | null;
  loading: boolean;
  isAuthenticated: boolean;
  role: "student" | "superAdmin" | null;
  indexNo: string | null;
  sportIds: string[];
  isSportAdmin: boolean;
  isSuperAdmin: boolean;
  refresh: () => Promise<SessionUser | null>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
};

const CLAIM_REFRESH_COOLDOWN_MS = 30_000;

function sameSessionUser(a: SessionUser | null, b: SessionUser | null): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.uid === b.uid &&
    a.role === b.role &&
    a.indexNo === b.indexNo &&
    a.displayName === b.displayName &&
    a.sportIds.join(",") === b.sportIds.join(",")
  );
}

export function useAuth(): AuthState {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const refreshedUidRef = useRef<string | null>(null);
  const lastRefreshAtRef = useRef<number>(0);

  useEffect(() => {
    const unsubscribe = onSessionChange((sessionUser) => {
      setUser((prev) => (sameSessionUser(prev, sessionUser) ? prev : sessionUser));
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    lastRefreshAtRef.current = Date.now();
    const next = await refreshClaims();
    setUser((prev) => (sameSessionUser(prev, next) ? prev : next));
    return next;
  }, []);

  // Automatically refresh custom claims once per signed-in session mount and on tab focus (30s cooldown)
  // so newly assigned or revoked `sportIds` appear without forcing sign-out / sign-in.
  useEffect(() => {
    const uid = user?.uid ?? null;
    if (!uid) {
      refreshedUidRef.current = null;
      return;
    }

    if (refreshedUidRef.current !== uid) {
      refreshedUidRef.current = uid;
      void refresh().catch(() => {
        // Keep existing cached session claims if network refresh fails
      });
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastRefreshAtRef.current < CLAIM_REFRESH_COOLDOWN_MS) return;
      void refresh().catch(() => {
        // Best-effort refresh on focus
      });
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [user?.uid, refresh]);

  const logout = useCallback(async () => {
    refreshedUidRef.current = null;
    await signOutSession();
    setUser(null);
  }, []);

  const logoutAll = useCallback(async () => {
    refreshedUidRef.current = null;
    try {
      await logoutAllDevices();
    } finally {
      setUser(null);
    }
  }, []);

  const role = user?.role ?? null;
  const sportIds = user?.sportIds ?? [];

  return {
    user,
    loading,
    isAuthenticated: Boolean(user),
    role,
    indexNo: user?.indexNo ?? null,
    sportIds,
    isSportAdmin: Boolean(user && user.role === "student" && sportIds.length > 0),
    isSuperAdmin: user?.role === "superAdmin",
    refresh,
    logout,
    logoutAll,
  };
}

export default useAuth;
