"use client";

import { useState, useEffect } from "react";
import type { User } from "firebase/auth";
import { subscribeToAuthChanges, logoutUser } from "@/lib/firebase/auth";

export type AuthState = {
  user: User | null;
  loading: boolean;
  isSportAdmin: boolean;
  isSuperAdmin: boolean;
  studentIndex: string;
};

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Demo user defaults for smooth interactive testing
  const [studentIndex, setStudentIndex] = useState("22CIS0275");
  const [isSportAdmin, setIsSportAdmin] = useState(true);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);

  useEffect(() => {
    const unsubscribe = subscribeToAuthChanges((firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const logout = async () => {
    await logoutUser();
    setUser(null);
  };

  return {
    user,
    loading,
    isAuthenticated: Boolean(user || studentIndex),
    studentIndex,
    setStudentIndex,
    isSportAdmin,
    setIsSportAdmin,
    isSuperAdmin,
    setIsSuperAdmin,
    logout,
  };
}

export default useAuth;
