"use client";

import { useState, useEffect, useCallback } from "react";
import { cancelMyRegistration, listMyRegistrations } from "@/lib/services/registrations";
import type { StudentRegistrationItem } from "@/lib/contracts/registrations";

export function useRegistrations(filterSportId?: string) {
  const [registrations, setRegistrations] = useState<StudentRegistrationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await listMyRegistrations();
      setRegistrations(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load registrations.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const cancelRegistration = useCallback(async (sportId: string) => {
    await cancelMyRegistration(sportId);
    setRegistrations((prev) =>
      prev.map((r) =>
        r.sportId === sportId
          ? { ...r, status: "cancelled", cancelledAt: new Date().toISOString() }
          : r
      )
    );
  }, []);

  const filteredRegistrations = filterSportId
    ? registrations.filter((r) => r.sportId.toLowerCase() === filterSportId.toLowerCase())
    : registrations;

  return {
    registrations,
    filteredRegistrations,
    loading,
    error,
    reload,
    cancelRegistration,
  };
}

export default useRegistrations;
