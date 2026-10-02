import Link from "next/link";

export default function Brand({ className = "", light = false }: { className?: string; light?: boolean }) {
  return (
    <Link className={`inline-flex items-center gap-3 text-left group ${className}`} href="/">
      <span
        className={`grid h-9 w-9 place-items-center rounded-xl transition-all duration-200 group-hover:scale-105 shrink-0 ${
          light
            ? "bg-white/10 text-white border border-white/20 shadow-xs"
            : "bg-primary-50 text-primary-800 border border-primary-100 shadow-xs dark:bg-primary-950/60 dark:text-primary-300 dark:border-primary-900/60"
        }`}
        aria-hidden="true"
      >
        <svg
          fill="none"
          viewBox="0 0 36 42"
          className="h-5 w-5 stroke-current stroke-[2]"
        >
          <path d="M18 1.5 34 7v12.1c0 10.1-6.7 16.9-16 21.4C8.7 36 2 29.2 2 19.1V7z" />
          <path d="M11 14.5h14v12H11zM14.5 11v19M21.5 11v19" />
        </svg>
      </span>
      <span className="flex flex-col">
        <span className="flex items-center gap-1.5 leading-none">
          <strong
            className={`text-base font-black tracking-tight ${
              light ? "text-white" : "text-slate-900 dark:text-white"
            }`}
          >
            Sabra
          </strong>
          <span
            className={`text-base font-black tracking-tight ${
              light ? "text-primary-300" : "text-primary-700 dark:text-primary-400"
            }`}
          >
            Sport
          </span>
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              light ? "bg-primary-300" : "bg-primary-600 dark:bg-primary-400"
            }`}
          />
        </span>
        <span
          className={`text-[9.5px] font-bold tracking-[0.2em] uppercase mt-1 leading-none ${
            light ? "text-white/70" : "text-slate-400 dark:text-slate-500"
          }`}
        >
          University Athletics
        </span>
      </span>
    </Link>
  );
}

export { Brand };
