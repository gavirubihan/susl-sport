import { type ReactNode } from "react";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral" | "primary";

export type StatusPillProps = {
  children?: ReactNode;
  status?: ReactNode;
  tone?: StatusTone;
  className?: string;
  size?: "sm" | "md";
};

export default function StatusPill({
  children,
  status,
  tone = "neutral",
  className = "",
  size = "md",
}: StatusPillProps) {
  const content = children ?? status;

  const toneClasses: Record<StatusTone, string> = {
    success:
      "bg-emerald-50 text-emerald-700 border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60",
    warning:
      "bg-amber-50 text-amber-700 border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60",
    danger:
      "bg-rose-50 text-rose-700 border-rose-200/60 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/60",
    info:
      "bg-sky-50 text-sky-700 border-sky-200/60 dark:bg-sky-950/40 dark:text-sky-300 dark:border-sky-800/60",
    neutral:
      "bg-slate-100 text-slate-600 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700/80",
    primary:
      "bg-primary-50 text-primary-700 border-primary-200/60 dark:bg-primary-950/40 dark:text-primary-300 dark:border-primary-800/60",
  };

  const sizeClasses = {
    sm: "px-2 py-0.5 text-[11px]",
    md: "px-2.5 py-1 text-xs",
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium leading-none ${sizeClasses[size]} ${toneClasses[tone]} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-80" />
      {content}
    </span>
  );
}

export { StatusPill };
