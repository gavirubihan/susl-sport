import Link from "next/link";

export default function Brand({ className = "", light = false }: { className?: string; light?: boolean }) {
  return (
    <Link className={`inline-flex items-center gap-2.5 text-left group ${className}`} href="/">
      <span
        className={`grid w-8 place-items-center shrink-0 ${
          light ? "text-white" : "text-primary-700 dark:text-primary-400"
        }`}
        aria-hidden="true"
      >
        <svg
          fill="none"
          viewBox="0 0 36 42"
          className="w-full stroke-current stroke-[1.5]"
        >
          <path d="M18 1.5 34 7v12.1c0 10.1-6.7 16.9-16 21.4C8.7 36 2 29.2 2 19.1V7z" />
          <path d="M11 14.5h14v12H11zM14.5 11v19M21.5 11v19" />
        </svg>
      </span>
      <span className="flex flex-col gap-0.5">
        <strong
          className={`text-[13px] font-bold tracking-tight leading-none ${
            light ? "text-white" : "text-slate-900 dark:text-slate-100"
          }`}
        >
          Sabaragamuwa
        </strong>
        <span
          className={`text-[10px] leading-tight ${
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
