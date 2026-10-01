"use client";

import { use } from "react";
import RegistrationsManagement from "@/components/sport-admin/RegistrationsManagement";

type PageProps = {
  params: Promise<{ sport: string }>;
};

export default function RegistrationsPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const sportName = resolvedParams.sport.charAt(0).toUpperCase() + resolvedParams.sport.slice(1);
  return <RegistrationsManagement sport={sportName} />;
}
