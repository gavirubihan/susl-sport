"use client";

import RouteErrorCard from "@/components/ui/RouteErrorCard";

export default function SportDetailError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorCard
      error={error}
      reset={reset}
      title="Unable to load sport page"
      description="We ran into an error while loading this sport's information. Please try again."
    />
  );
}
