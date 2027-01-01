"use client";

import { useEffect } from "react";
import Button from "@/components/ui/Button";
import Icon from "@/components/icons/Icon";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center p-6 text-center">
      <div className="max-w-md rounded-2xl border border-red-200 bg-white p-8 shadow-xl dark:border-red-900/50 dark:bg-slate-900">
        <span className="mb-4 inline-flex h-14 w-14 items-center justify-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400">
          <Icon name="x" size={28} />
        </span>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Something went wrong!
        </h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          An error occurred while loading this section. Please try again.
        </p>
        <div className="mt-6 flex justify-center">
          <Button variant="primary" onClick={() => reset()}>
            Try Again
          </Button>
        </div>
      </div>
    </div>
  );
}
