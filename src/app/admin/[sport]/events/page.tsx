"use client";

import { use } from "react";
import EventsManagement from "@/components/sport-admin/EventsManagement";

type PageProps = {
  params: Promise<{ sport: string }>;
};

export default function EventsPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const sportName = resolvedParams.sport.charAt(0).toUpperCase() + resolvedParams.sport.slice(1);
  return <EventsManagement sport={sportName} />;
}
