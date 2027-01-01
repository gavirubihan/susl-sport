"use client";

import { use } from "react";
import EventsManagement from "@/components/sport-admin/EventsManagement";

type PageProps = {
  params: Promise<{ sport: string }>;
};

export default function EventsPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const sportId = decodeURIComponent(resolvedParams.sport).toLowerCase();
  return <EventsManagement sport={sportId} />;
}
