"use client";

import { use } from "react";
import PracticeTimetableManagement from "@/components/sport-admin/PracticeTimetableManagement";

type PageProps = {
  params: Promise<{ sport: string }>;
};

export default function TimetablePage({ params }: PageProps) {
  const resolvedParams = use(params);
  const sportName = resolvedParams.sport.charAt(0).toUpperCase() + resolvedParams.sport.slice(1);
  return <PracticeTimetableManagement sport={sportName} />;
}
