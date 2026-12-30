import Image from "next/image";
import Link from "next/link";

export default function Brand({ className = "", light = false }: { className?: string; light?: boolean }) {
  return (
    <Link className={`inline-flex items-center gap-2.5 text-left group ${className}`} href="/">
      <Image
        src="/images/susl-logo.png"
        alt="Sabaragamuwa University of Sri Lanka"
        width={40}
        height={40}
        loading="eager"
        className={`h-10 w-10 shrink-0 rounded-full object-contain transition-transform duration-200 group-hover:scale-105 ${
          light ? "bg-white ring-1 ring-white/30 shadow-xs" : ""
        }`}
      />
      <span className="flex flex-col">
        <strong
          className={`text-[15px] sm:text-base font-bold leading-tight tracking-tight ${
            light ? "text-white" : "text-primary-700 dark:text-white"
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

