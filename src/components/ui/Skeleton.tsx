import type { ReactNode } from "react";
import Icon, { type IconName } from "@/components/icons/Icon";

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`skeleton-shimmer rounded-lg ${className}`} />;
}

function SkeletonRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div aria-busy="true" aria-label={label} role="status">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

function formatSlugTitle(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((part) => part[0].toUpperCase() + part.slice(1))
    .join(" ");
}

/**
 * Matches the 4 featured sport cards fetched from the database on `/`.
 * Section headings and links render directly as real UI outside Suspense.
 */
export function FeaturedSportsGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <SkeletonRegion label="Loading featured sports">
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900"
          >
            <Skeleton className="h-48 w-full rounded-none" />
            <div className="flex items-center justify-between gap-3 p-5">
              <div className="flex items-center gap-3">
                <Skeleton className="size-10 shrink-0 rounded-lg" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
              <Skeleton className="size-10 shrink-0 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}

/**
 * Matches the upcoming events grid fetched from the database on `/`.
 */
export function HomeEventsGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <SkeletonRegion label="Loading upcoming events">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-4.5 shadow-xs sm:gap-4.5 sm:p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <Skeleton className="size-14 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-4 w-4/5" />
              <Skeleton className="h-3 w-28" />
            </div>
            <Skeleton className="size-9 shrink-0 rounded-full sm:size-10" />
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}

const HOME_STAT_ITEMS: Array<[string, IconName]> = [
  ["Total sports", "trophy"],
  ["Active students", "people"],
  ["Upcoming events", "calendar"],
  ["Varsity squad members", "shield"],
];

/**
 * Home stats band: renders real icons and real labels immediately;
 * shimmers only the 4 numeric counts fetched from the database.
 */
export function HomeStatsBandSkeleton() {
  return (
    <SkeletonRegion label="Loading portal statistics">
      <div className="page-container grid grid-cols-2 gap-4 sm:gap-8 lg:grid-cols-4">
        {HOME_STAT_ITEMS.map(([label, icon]) => (
          <div
            className="flex min-w-0 flex-col items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/60 p-3.5 sm:flex-row sm:items-center sm:gap-4 sm:border-0 sm:bg-transparent sm:p-0 dark:border-slate-800 dark:bg-slate-800/40 sm:dark:bg-transparent"
            key={label}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-700 sm:h-12 sm:w-12 dark:bg-primary-950/60 dark:text-primary-300">
              <Icon name={icon} size={20} />
            </span>
            <div className="min-w-0">
              <Skeleton className="h-6 w-12 sm:h-7 sm:w-14" />
              <span className="mt-1 block truncate text-xs text-slate-500 dark:text-slate-400">
                {label}
              </span>
            </div>
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}

/**
 * Matches public `/sports` directory cards ONLY: compact horizontal rows on mobile,
 * editorial cover + overlapping crest cards on tablet/desktop.
 * Page heading and filter bar render directly as real UI outside this skeleton.
 */
export function SportsDirectorySkeleton({ count = 6 }: { count?: number }) {
  return (
    <SkeletonRegion label="Loading sports directory">
      {/* Mobile compact horizontal rows */}
      <div className="flex flex-col gap-3 sm:hidden">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200/90 bg-white p-3 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <Skeleton className="size-20 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3 w-28" />
                <Skeleton className="h-3 w-8" />
              </div>
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-full" />
            </div>
            <Skeleton className="size-9 shrink-0 rounded-full" />
          </div>
        ))}
      </div>

      {/* Tablet & Desktop editorial grid */}
      <div className="hidden gap-6 sm:grid sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }).map((_, idx) => (
          <div
            key={idx}
            className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <Skeleton className="h-44 w-full rounded-none" />
            <div className="px-6 pb-6">
              <div className="-mt-7 mb-3.5 flex items-end justify-between gap-3">
                <Skeleton className="relative z-10 size-14 rounded-2xl ring-4 ring-white dark:ring-slate-900" />
                <Skeleton className="h-5 w-28 rounded-full" />
              </div>
              <Skeleton className="h-5 w-36" />
              <div className="mt-2 space-y-1.5">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-3/4" />
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-9 w-28 rounded-xl" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}

const SPORT_DETAIL_TABS = ["Overview", "Team", "Practice Timetable", "Events", "Gallery"];

/**
 * Matches `/sports/[slug]` detail page: keeps static breadcrumb prefix, tab labels,
 * section eyebrows, KPI labels, and department/office-hours text real; shimmers only
 * database-fetched sport details, counts, and contact fields.
 */
export function SportDetailSkeleton({ slug }: { slug?: string } = {}) {
  const titleFromSlug = slug ? formatSlugTitle(decodeURIComponent(slug)) : "";

  return (
    <SkeletonRegion label="Loading sport details">
      <div className="min-h-dvh bg-slate-50/60 py-4 sm:py-8 dark:bg-slate-950">
        <div className="page-container">
          {/* Breadcrumb — real fixed prefix */}
          <nav
            aria-label="Breadcrumb"
            className="mb-3.5 flex items-center gap-2 text-xs text-slate-500 sm:mb-6 dark:text-slate-400"
          >
            <span>Home</span>
            <span>›</span>
            <span>Sports</span>
            <span>›</span>
            {titleFromSlug ? (
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                {titleFromSlug}
              </span>
            ) : (
              <Skeleton className="h-3.5 w-24" />
            )}
          </nav>

          {/* Top Hero Card */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="bg-slate-900 p-5 sm:p-10 md:p-14">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                <div className="flex-1 space-y-3">
                  <div className="flex items-center gap-3.5 sm:gap-5">
                    <Skeleton className="size-16 shrink-0 rounded-2xl bg-white/15 sm:size-20" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <Skeleton className="h-3.5 w-36 bg-white/15" />
                      {titleFromSlug ? (
                        <h1 className="truncate text-2xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
                          {titleFromSlug}
                        </h1>
                      ) : (
                        <Skeleton className="h-8 w-48 max-w-full bg-white/20 sm:h-11 sm:w-64" />
                      )}
                    </div>
                  </div>
                  <Skeleton className="h-4 w-full max-w-xl bg-white/15 sm:ml-[100px]" />
                  <div className="flex gap-4 sm:pl-[100px]">
                    <Skeleton className="h-3.5 w-28 bg-white/15" />
                    <Skeleton className="h-3.5 w-28 bg-white/15" />
                  </div>
                </div>
                <Skeleton className="h-11 w-full rounded-xl bg-white/20 sm:h-12 sm:w-48" />
              </div>
            </div>

            {/* Real fixed tab labels */}
            <div className="flex gap-6 overflow-x-auto border-t border-slate-100 px-4 [-ms-overflow-style:none] [scrollbar-width:none] sm:gap-8 sm:px-8 dark:border-slate-800 [&::-webkit-scrollbar]:hidden">
              {SPORT_DETAIL_TABS.map((tab) => (
                <span
                  key={tab}
                  className={`shrink-0 whitespace-nowrap pb-3.5 pt-4 text-sm font-semibold ${
                    tab === "Overview"
                      ? "border-b-[3px] border-primary-700 text-primary-700 dark:border-primary-400 dark:text-primary-400"
                      : "border-b-[3px] border-transparent text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {tab}
                </span>
              ))}
            </div>
          </div>

          {/* Overview content */}
          <div className="grid grid-cols-1 gap-6 pb-12 pt-6 lg:grid-cols-[1.5fr_1fr]">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-7 md:p-8 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                About the sport
              </span>
              {titleFromSlug ? (
                <h2 className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  {titleFromSlug} at Sabaragamuwa
                </h2>
              ) : (
                <Skeleton className="mt-2 h-7 w-64 max-w-full" />
              )}
              <div className="mt-4 space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-11/12" />
              </div>
              {/* 3-col horizontal KPI strip: real labels, shimmer only counts */}
              <div className="mt-6 grid grid-cols-3 divide-x divide-slate-200/80 rounded-xl border border-slate-100 bg-slate-50/70 py-3.5 text-center sm:mt-8 sm:py-5 dark:divide-slate-700/70 dark:border-slate-800 dark:bg-slate-800/40">
                {["Squad members", "Weekly sessions", "Upcoming events"].map((kpiLabel) => (
                  <div key={kpiLabel} className="flex min-w-0 flex-col items-center px-2 sm:px-4">
                    <Skeleton className="h-7 w-10" />
                    <span className="mt-1 block text-xs leading-tight text-slate-500 dark:text-slate-400">
                      {kpiLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <aside className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
                  Team contact
                </span>
                <div className="mt-5 flex items-center gap-3.5">
                  <Skeleton className="size-12 shrink-0 rounded-full" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-36 max-w-full" />
                    <Skeleton className="h-3 w-28" />
                  </div>
                </div>
                <div className="my-5 border-t border-slate-100 dark:border-slate-800" />
                <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300">
                  <Skeleton className="h-4 w-52 max-w-full" />
                  <Skeleton className="h-4 w-36" />
                  <p className="flex items-center gap-2.5">
                    <Icon name="location" size={16} className="shrink-0 text-slate-400" />
                    <span>Department of Physical Education</span>
                  </p>
                </div>
              </div>
              <div className="mt-6 rounded-xl bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800/50 dark:text-slate-400">
                Office hours: Monday–Friday, 9:00 AM–4:00 PM
              </div>
            </aside>
          </div>
        </div>
      </div>
    </SkeletonRegion>
  );
}

/**
 * Matches `/profile` page: keeps fixed tab labels and static card heading real;
 * shimmers only dynamic student identity details and field values.
 */
export function ProfilePageSkeleton() {
  return (
    <SkeletonRegion label="Loading your profile">
      <div className="space-y-6">
        {/* Identity banner — dynamic avatar, name, index & role */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <Skeleton className="size-16 shrink-0 rounded-full sm:size-20" />
              <div className="space-y-2">
                <Skeleton className="h-6 w-44" />
                <Skeleton className="h-4 w-32" />
                <div className="flex gap-2">
                  <Skeleton className="h-5 w-20 rounded-full" />
                  <Skeleton className="h-5 w-24 rounded-full" />
                </div>
              </div>
            </div>
            <Skeleton className="h-10 w-full rounded-xl sm:w-36" />
          </div>
        </div>

        {/* Real fixed tab labels */}
        <div className="flex gap-6 overflow-x-auto border-b border-slate-200 dark:border-slate-800">
          <span className="shrink-0 whitespace-nowrap border-b-2 border-primary-700 pb-3 text-sm font-semibold text-primary-700 dark:border-primary-400 dark:text-primary-400">
            Profile Details
          </span>
          <span className="shrink-0 whitespace-nowrap border-b-2 border-transparent pb-3 text-sm font-semibold text-slate-500 dark:text-slate-400">
            Registered Sports
          </span>
        </div>

        {/* Real static card heading, shimmer only DB-fetched field values */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6 flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                University Identity
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Verified from university student records.
              </p>
            </div>
            <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Icon name="shield" size={14} />
              <span>Read-only</span>
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded-lg" />
            ))}
          </div>
        </div>
      </div>
    </SkeletonRegion>
  );
}

export type TableHeaderSpec = string | { label: string; align?: "left" | "right" };

/**
 * Matches admin dashboard tables: card rows on mobile, real `<thead>` + shimmer
 * `<tbody>` rows on desktop when `headers` are provided.
 */
export function ResponsiveTableSkeleton({
  rows = 5,
  columns = 5,
  variant = "default",
  headers,
}: {
  rows?: number;
  columns?: number;
  variant?: "default" | "compact";
  headers?: TableHeaderSpec[];
}) {
  const colCount = headers ? headers.length : columns;

  return (
    <SkeletonRegion label="Loading records">
      {/* Mobile card list */}
      {variant === "compact" ? (
        <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
          {Array.from({ length: Math.min(rows, 5) }).map((_, i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-3">
              <Skeleton className="size-10 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-3 w-12 shrink-0" />
                </div>
              </div>
              <Skeleton className="size-4 shrink-0 rounded-xs" />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
          {Array.from({ length: Math.min(rows, 5) }).map((_, i) => (
            <li key={i} className="space-y-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <Skeleton className="size-9 shrink-0 rounded-full" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <Skeleton className="h-4 w-32" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <Skeleton className="h-6 w-16 shrink-0 rounded-full" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-8 w-20 rounded-lg" />
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Desktop table — real thead when headers provided */}
      {headers ? (
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-400">
                {headers.map((header, idx) => {
                  const label = typeof header === "string" ? header : header.label;
                  const alignRight = typeof header === "object" && header.align === "right";
                  const isFirst = idx === 0;
                  const isLast = idx === headers.length - 1;
                  return (
                    <th
                      key={`${label}-${idx}`}
                      className={`py-3 ${isFirst ? "pl-6 pr-3" : isLast ? "pl-3 pr-6" : "px-3"} ${
                        alignRight ? "text-right" : ""
                      }`}
                    >
                      {label}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {Array.from({ length: rows }).map((_, r) => (
                <tr key={r}>
                  {headers.map((header, c) => {
                    const alignRight = typeof header === "object" && header.align === "right";
                    const isFirst = c === 0;
                    const isLast = c === colCount - 1;
                    return (
                      <td
                        key={c}
                        className={`py-3.5 ${isFirst ? "pl-6 pr-3" : isLast ? "pl-3 pr-6" : "px-3"} ${
                          alignRight ? "text-right" : ""
                        }`}
                      >
                        {isFirst ? (
                          <div className="flex items-center gap-2.5">
                            <Skeleton
                              className={`shrink-0 ${
                                variant === "compact" ? "size-10 rounded-lg" : "size-8 rounded-full"
                              }`}
                            />
                            <Skeleton className="h-4 w-24" />
                          </div>
                        ) : isLast ? (
                          <Skeleton className="ml-auto h-7 w-16 rounded-lg" />
                        ) : (
                          <Skeleton className={`h-3.5 ${c % 2 === 0 ? "w-16" : "w-28"}`} />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="hidden divide-y divide-slate-100 md:block dark:divide-slate-800">
          {Array.from({ length: rows }).map((_, r) => (
            <div
              key={r}
              className="grid items-center gap-4 px-6 py-4"
              style={{ gridTemplateColumns: `repeat(${colCount}, minmax(0, 1fr))` }}
            >
              {Array.from({ length: colCount }).map((_, c) =>
                c === 0 ? (
                  <div key={c} className="flex items-center gap-2.5">
                    <Skeleton
                      className={`shrink-0 ${
                        variant === "compact" ? "size-10 rounded-lg" : "size-8 rounded-full"
                      }`}
                    />
                    <Skeleton className="h-4 w-24" />
                  </div>
                ) : c === colCount - 1 ? (
                  <Skeleton key={c} className="ml-auto h-7 w-16 rounded-lg" />
                ) : (
                  <Skeleton key={c} className={`h-3.5 ${c % 2 === 0 ? "w-16" : "w-28"}`} />
                )
              )}
            </div>
          ))}
        </div>
      )}
    </SkeletonRegion>
  );
}

/**
 * Matches Super Admin `ManageAllSports`: compact horizontal cards on mobile,
 * cover + crest editorial cards on tablet/desktop.
 */
export function AdminSportsGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <SkeletonRegion label="Loading sports">
      {/* Mobile compact horizontal cards */}
      <div className="flex flex-col gap-3 sm:hidden">
        {Array.from({ length: Math.min(count, 5) }).map((_, i) => (
          <div
            key={i}
            className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-start gap-3">
              <Skeleton className="size-14 shrink-0 rounded-xl" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <Skeleton className="h-3 w-32" />
                <div className="flex gap-3">
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="h-3 w-14" />
                  <Skeleton className="h-3 w-20" />
                </div>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
              <Skeleton className="h-10 flex-1 rounded-lg" />
              <Skeleton className="size-9 rounded-lg" />
              <Skeleton className="size-9 rounded-lg" />
            </div>
          </div>
        ))}
      </div>

      {/* Tablet & Desktop editorial grid */}
      <div className="hidden gap-6 sm:grid sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }).map((_, i) => (
          <div
            key={i}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <Skeleton className="h-36 w-full rounded-none" />
            <div className="px-5 pb-5">
              <div className="-mt-7 mb-3 flex items-end justify-between gap-2">
                <Skeleton className="relative z-10 size-14 rounded-2xl ring-4 ring-white dark:ring-slate-900" />
                <Skeleton className="h-3 w-28" />
              </div>
              <Skeleton className="h-5 w-32" />
              <div className="mt-2 space-y-1.5">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-3/4" />
              </div>
              <Skeleton className="my-4 h-14 w-full rounded-xl" />
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-3 w-20" />
              </div>
              <div className="mt-4 flex gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <Skeleton className="h-10 flex-1 rounded-lg" />
                <Skeleton className="size-9 rounded-lg" />
                <Skeleton className="size-9 rounded-lg" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}

const WEEKDAYS_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * Matches `PracticeTimetableManagement` Calendar view: renders the 7 real weekday
 * column labels and shimmers only the dynamic practice session cards.
 */
export function TimetableCalendarSkeleton() {
  return (
    <SkeletonRegion label="Loading practice timetable">
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
          {WEEKDAYS_SHORT.map((day, i) => (
            <div
              key={day}
              className="flex min-h-[140px] flex-col gap-2 rounded-xl border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/40"
            >
              <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                {day}
              </span>
              <Skeleton className="h-16 w-full rounded-lg" />
              {i % 2 === 0 && <Skeleton className="h-14 w-full rounded-lg" />}
            </div>
          ))}
        </div>
      </div>
    </SkeletonRegion>
  );
}

/**
 * Matches `EventsManagement` event cards on mobile and desktop.
 */
export function EventsListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <SkeletonRegion label="Loading events">
      <div className="flex flex-col gap-4">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center gap-3 sm:shrink-0">
              <Skeleton className="h-16 w-16 rounded-xl" />
              <Skeleton className="h-16 w-24 rounded-xl sm:h-20 sm:w-32" />
            </div>
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex gap-2">
                <Skeleton className="h-5 w-16 rounded" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3.5 w-full max-w-md" />
              <div className="flex gap-4">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-3 w-28" />
              </div>
            </div>
            <div className="flex items-center gap-2 sm:shrink-0">
              <Skeleton className="h-9 w-20 rounded-lg" />
              <Skeleton className="size-9 rounded-lg" />
              <Skeleton className="size-9 rounded-lg" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}

/**
 * Matches `SportDetailsEditor`: renders real static page heading and section titles,
 * shimmering only the dynamic DB-fetched form fields and media previews.
 */
export function SportDetailsEditorSkeleton() {
  return (
    <SkeletonRegion label="Loading sport details">
      <div className="space-y-6 pb-16">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Sport Details
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Update the information students see on the public sport page.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Basic Info</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Sport name, classification, and public visibility.
            </p>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
            <Skeleton className="h-12 w-full rounded-lg" />
            <Skeleton className="h-12 w-full rounded-lg" />
            <Skeleton className="h-12 w-full rounded-lg" />
          </div>
          <Skeleton className="mt-5 h-24 w-full rounded-lg" />
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Sport Branding &amp; Media
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Logo and cover photo displayed on the public portal.
            </p>
          </div>
          <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
            <Skeleton className="size-24 shrink-0 rounded-2xl" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3.5 w-64 max-w-full" />
              <Skeleton className="h-9 w-28 rounded-lg" />
            </div>
          </div>
          <div className="my-6 border-t border-slate-100 dark:border-slate-800" />
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <Skeleton className="h-32 w-full shrink-0 rounded-xl sm:w-52" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3.5 w-64 max-w-full" />
              <Skeleton className="h-9 w-28 rounded-lg" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 pb-4 dark:border-slate-800">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Coach &amp; Contact Info
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Public contact details shown to students.
            </p>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-5 sm:grid-cols-3">
            <Skeleton className="h-12 w-full rounded-lg" />
            <Skeleton className="h-12 w-full rounded-lg" />
            <Skeleton className="h-12 w-full rounded-lg" />
          </div>
        </div>
      </div>
    </SkeletonRegion>
  );
}

/**
 * Matches Super Admin Recent Activity feed items.
 */
export function ActivityFeedSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <SkeletonRegion label="Loading recent activity">
      <div className="space-y-3.5">
        {Array.from({ length: rows }).map((_, i) => (
          <div
            key={i}
            className="flex items-start gap-2.5 border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-800"
          >
            <Skeleton className="size-7 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-4/5" />
              <Skeleton className="h-3 w-24" />
            </div>
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}

/**
 * Matches Sport Admin Dashboard compact list panels & Historical Teams list.
 */
export function CompactListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <SkeletonRegion label="Loading items">
      <div className="divide-y divide-slate-100 dark:divide-slate-800">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-48 max-w-full" />
            </div>
            <Skeleton className="h-6 w-16 shrink-0 rounded-full" />
          </div>
        ))}
      </div>
    </SkeletonRegion>
  );
}

export default Skeleton;
