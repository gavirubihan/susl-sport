"use client";

import { use } from "react";
import TeamRosterManagement from "@/components/sport-admin/TeamRosterManagement";

type PageProps = {
  params: Promise<{ sport: string }>;
};

export default function RosterPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const sportName = resolvedParams.sport.charAt(0).toUpperCase() + resolvedParams.sport.slice(1);
  return <TeamRosterManagement sport={sportName} />;
}
