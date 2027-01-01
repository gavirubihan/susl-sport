"use client";

import RouteErrorCard from "@/components/ui/RouteErrorCard";

export default function ProfileError({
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
      title="Unable to load your profile"
      description="Please try again to access your student profile and sport registrations."
    />
  );
}
