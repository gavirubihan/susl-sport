import Link from "next/link";

export default function Brand({ className = "", light = false }: { className?: string; light?: boolean }) {
  return (
    <Link className={`inline-flex items-center gap-3 text-left group ${className}`} href="/">
      <svg
        fill="none"
        viewBox="0 0 36 42"
        className={`h-9 w-8 shrink-0 transition-transform duration-200 group-hover:scale-105 stroke-[2] ${
          light
            ? "stroke-white text-white"
            : "stroke-primary-700 text-primary-700 dark:stroke-primary-400 dark:text-primary-400"
        }`}
        aria-hidden="true"
      >
        <path d="M18 1.5 34 7v12.1c0 10.1-6.7 16.9-16 21.4C8.7 36 2 29.2 2 19.1V7z" />
        <path d="M11 14.5h14v12H11zM14.5 11v19M21.5 11v19" />
      </svg>
      <span className="flex flex-col">
        <strong
          className={`text-[15px] sm:text-base font-bold leading-tight tracking-tight ${
            light ? "text-white" : "text-slate-900 dark:text-white"
          }`}
        >
          Sabaragamuwa
        </strong>
        <span
          className={`text-[11px] sm:text-xs font-normal leading-tight ${
            light ? "text-white/80" : "text-slate-500 dark:text-slate-400"
          }`}
        >
          University of Sri Lanka
        </span>
      </span>
    </Link>
  );
}

export { Brand };

