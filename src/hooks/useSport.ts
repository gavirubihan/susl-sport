"use client";

import { useState, useEffect } from "react";
import type { PublicSportBundle, PublicSportDetail } from "@/lib/contracts/sports";

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: { message?: string };
}

export function useSport(slug: string) {
  const [bundle, setBundle] = useState<PublicSportBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) {
      setBundle(null);
      setLoading(false);
      return;
    }

    let isMounted = true;
    setLoading(true);
    setError(null);

    fetch(`/api/sports/${encodeURIComponent(slug.toLowerCase())}`)
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as ApiEnvelope<PublicSportBundle> | null;
        if (!res.ok || !json?.ok || !json.data) {
          throw new Error(json?.error?.message ?? "Sport not found.");
        }
        return json.data;
      })
      .then((data) => {
        if (isMounted) setBundle(data);
      })
      .catch((err) => {
        if (isMounted) {
          setBundle(null);
          setError(err instanceof Error ? err.message : "Failed to load sport.");
        }
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [slug]);

  const sport: PublicSportDetail | null = bundle?.sport ?? null;
  return { bundle, sport, loading, error };
}

export default useSport;
