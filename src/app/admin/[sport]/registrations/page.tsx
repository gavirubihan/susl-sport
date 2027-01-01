"use client";

import { use } from "react";
import RegistrationsManagement from "@/components/sport-admin/RegistrationsManagement";

type PageProps = {
  params: Promise<{ sport: string }>;
};

export default function RegistrationsPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const sportId = decodeURIComponent(resolvedParams.sport).toLowerCase();
  return <RegistrationsManagement sport={sportId} />;
}
