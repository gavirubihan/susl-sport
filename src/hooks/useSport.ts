"use client";

import { useState, useEffect } from "react";
import { getSportBySlug } from "@/lib/firebase/firestore";
import type { SportCatalogItem } from "@/types/sport";

export function useSport(slug: string) {
  const [sport, setSport] = useState<SportCatalogItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);

    getSportBySlug(slug).then((result) => {
      if (isMounted) {
        setSport(result || null);
        setLoading(false);
      }
    });

    return () => {
      isMounted = false;
    };
  }, [slug]);

  return { sport, loading };
}

export default useSport;
