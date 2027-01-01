"use client";

import { useEffect } from "react";
import Button from "./Button";
import Icon from "../icons/Icon";

export default function RouteErrorCard({
  error,
  reset,
  title = "Unable to load this section",
  description = "Something went wrong while loading this page. Please try again.",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  title?: string;
  description?: string;
}) {
  useEffect(() => {
    console.error("Route error:", error);
  }, [error]);

  return (
    <div className="flex min-h-[50dvh] flex-col items-center justify-center p-6 text-center">
      <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-6 shadow-sm sm:p-8 dark:border-red-900/50 dark:bg-slate-900">
        <span
          aria-hidden="true"
          className="mx-auto mb-4 grid size-14 place-items-center rounded-full bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400"
        >
          <Icon name="x" size={26} />
        </span>
        <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
          {title}
        </h2>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{description}</p>
        <div className="mt-6 flex justify-center">
          <Button variant="primary" onClick={reset}>
            Try Again
          </Button>
        </div>
      </div>
    </div>
  );
}

export { RouteErrorCard };
