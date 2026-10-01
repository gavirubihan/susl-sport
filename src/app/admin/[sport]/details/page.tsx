"use client";

import { use } from "react";
import SportDetailsEditor from "@/components/sport-admin/SportDetailsEditor";

type PageProps = {
  params: Promise<{ sport: string }>;
};

export default function DetailsPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const sportName = resolvedParams.sport.charAt(0).toUpperCase() + resolvedParams.sport.slice(1);
  return <SportDetailsEditor sport={sportName} />;
}
