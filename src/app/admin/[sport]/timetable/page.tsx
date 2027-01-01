"use client";

import { use } from "react";
import PracticeTimetableManagement from "@/components/sport-admin/PracticeTimetableManagement";

type PageProps = {
  params: Promise<{ sport: string }>;
};

export default function TimetablePage({ params }: PageProps) {
  const resolvedParams = use(params);
  const sportId = decodeURIComponent(resolvedParams.sport).toLowerCase();
  return <PracticeTimetableManagement sport={sportId} />;
}
