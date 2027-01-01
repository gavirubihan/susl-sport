"use client";

import RouteErrorCard from "@/components/ui/RouteErrorCard";

export default function SportsError({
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
      title="Unable to load sports directory"
      description="We couldn't fetch the university sports list right now. Please try again."
    />
  );
}
