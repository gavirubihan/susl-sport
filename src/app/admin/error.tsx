"use client";

import RouteErrorCard from "@/components/ui/RouteErrorCard";

export default function AdminError({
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
      title="Unable to load admin workspace"
      description="An error occurred in the administration portal. Please try again."
    />
  );
}
