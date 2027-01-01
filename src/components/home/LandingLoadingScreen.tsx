export default function LandingLoadingScreen() {
  return (
    <div
      aria-label="Loading Sabaragamuwa University Sports Portal"
      aria-live="polite"
      className="relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-white px-6 text-center transition-colors dark:bg-slate-950"
      role="status"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute size-64 rounded-full bg-primary-700/[0.06] blur-3xl dark:bg-primary-500/10"
      />

      <div className="relative flex flex-col items-center">
        <div className="grid size-16 place-items-center rounded-2xl border border-primary-100/90 bg-primary-50/70 shadow-xs sm:size-[72px] dark:border-primary-900/60 dark:bg-primary-950/50">
          <svg
            aria-hidden="true"
            className="h-9 w-8 stroke-primary-700 stroke-[2] dark:stroke-primary-400"
            fill="none"
            viewBox="0 0 36 42"
          >
            <path d="M18 1.5 34 7v12.1c0 10.1-6.7 16.9-16 21.4C8.7 36 2 29.2 2 19.1V7z" />
            <path d="M11 14.5h14v12H11zM14.5 11v19M21.5 11v19" />
          </svg>
        </div>

        <strong className="mt-5 text-base font-bold tracking-tight text-slate-900 sm:text-lg dark:text-white">
          Sabaragamuwa University
        </strong>
        <span className="mt-1 text-xs font-semibold uppercase tracking-[0.2em] text-primary-700 dark:text-primary-400">
          Sports Portal
        </span>

        <div
          aria-hidden="true"
          className="mt-7 h-1 w-36 overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
        >
          <div className="animate-loading-bar h-full w-1/2 rounded-full bg-primary-700 dark:bg-primary-400" />
        </div>

        <span className="sr-only">Loading...</span>
      </div>
    </div>
  );
}

export { LandingLoadingScreen };
