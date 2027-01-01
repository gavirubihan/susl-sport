"use client";

import { useState, useEffect, useCallback } from "react";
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

export function useAuth(): AuthState {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onSessionChange((sessionUser) => {
      setUser(sessionUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const refresh = useCallback(async () => {
    const next = await refreshClaims();
    setUser(next);
    return next;
  }, []);

  const logout = useCallback(async () => {
    await signOutSession();
    setUser(null);
  }, []);

  const logoutAll = useCallback(async () => {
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
