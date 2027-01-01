"use client";

import { use } from "react";
import TeamRosterManagement from "@/components/sport-admin/TeamRosterManagement";

type PageProps = {
  params: Promise<{ sport: string }>;
};

export default function RosterPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const sportId = decodeURIComponent(resolvedParams.sport).toLowerCase();
  return <TeamRosterManagement sport={sportId} />;
}
