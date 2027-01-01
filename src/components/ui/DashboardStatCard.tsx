import Icon, { type IconName } from "@/components/icons/Icon";
import { Skeleton } from "@/components/ui/Skeleton";

export type DashboardStatCardProps = {
  value: string;
  label: string;
  icon: IconName;
  note?: string;
  loading?: boolean;
  noteLoading?: boolean;
};

/**
 * Responsive dashboard KPI card designed for crisp 2×2 grids on mobile
 * and 4-column rows on desktop. Icons and labels always render as real UI;
 * only dynamic values (and optional dynamic notes) shimmer while loading.
 */
export default function DashboardStatCard({
  value,
  label,
  icon,
  note,
  loading = false,
  noteLoading = false,
}: DashboardStatCardProps) {
  return (
    <article
      aria-busy={loading || noteLoading ? "true" : undefined}
      className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-700 sm:size-10 dark:bg-primary-950 dark:text-primary-300">
          <Icon name={icon} size={18} />
        </span>
        {noteLoading ? (
          <Skeleton className="hidden h-3 w-20 sm:block" />
        ) : (
          note && (
            <span className="hidden truncate text-xs font-medium text-slate-500 sm:inline dark:text-slate-400">
              {note}
            </span>
          )
        )}
      </div>

      <div className="mt-3 min-w-0 sm:mt-4">
        {loading ? (
          <Skeleton className="mt-0.5 h-6 w-12 sm:h-7 sm:w-16" />
        ) : (
          <strong className="block truncate text-xl font-extrabold tracking-tight tabular-nums text-slate-900 sm:text-2xl dark:text-slate-100">
            {value}
          </strong>
        )}
        <p className="mt-0.5 truncate text-xs font-semibold text-slate-700 sm:font-medium sm:text-slate-500 dark:text-slate-200 sm:dark:text-slate-400">
          {label}
        </p>
        {noteLoading ? (
          <Skeleton className="mt-1.5 h-3 w-20 sm:hidden" />
        ) : (
          note && (
            <p className="mt-1 truncate text-xs text-slate-500 sm:hidden dark:text-slate-400">
              {note}
            </p>
          )
        )}
      </div>
    </article>
  );
}

export { DashboardStatCard };
