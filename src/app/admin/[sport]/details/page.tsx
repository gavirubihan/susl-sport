"use client";

import { use } from "react";
import SportDetailsEditor from "@/components/sport-admin/SportDetailsEditor";

type PageProps = {
  params: Promise<{ sport: string }>;
};

export default function DetailsPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const sportId = decodeURIComponent(resolvedParams.sport).toLowerCase();
  return <SportDetailsEditor sport={sportId} />;
}
