import Link from "next/link";

export default function Brand({ className = "", light = false }: { className?: string; light?: boolean }) {
  return (
    <Link className={`inline-flex items-center gap-3 text-left group ${className}`} href="/">
     <span
  className={`grid h-10 w-10 shrink-0 place-items-center transition-all duration-200 group-hover:scale-105 ${
    light
      ? "text-white"
      : "text-primary-700 dark:text-primary-400"
  }`}
  aria-hidden="true"
>
        <svg
          fill="none"
          viewBox="0 0 36 42"
         className="h-9 w-9 stroke-current stroke-[1.5]"
        >
          <path d="M18 1.5 34 7v12.1c0 10.1-6.7 16.9-16 21.4C8.7 36 2 29.2 2 19.1V7z" />
          <path d="M11 14.5h14v12H11zM14.5 11v19M21.5 11v19" />
        </svg>
      </span>
      <span className="flex flex-col">
  <span className="flex items-center gap-1.5 leading-none">
    <strong
      className={`text-base font-black tracking-tight ${
        light
          ? "text-white"
          : "text-slate-900 dark:text-white"
      }`}
    >
      Sabaragamuwa
    </strong>
  </span>

  <span
    className={`text-xs font-normal tracking-normal mt-1 leading-none ${
      light
        ? "text-white/70"
        : "text-slate-400 dark:text-slate-400"
    }`}
  >
    University of Sri Lanka
  </span>
</span>
   
    </Link>
  );
}

export { Brand };
