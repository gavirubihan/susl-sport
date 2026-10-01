export type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  copy: string;
  className?: string;
};

export default function SectionHeading({
  eyebrow,
  title,
  copy,
  className = "",
}: SectionHeadingProps) {
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
        {eyebrow}
      </span>
      <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl dark:text-slate-100">
        {title}
      </h2>
      <p className="max-w-xl text-sm text-slate-600 dark:text-slate-400">
        {copy}
      </p>
    </div>
  );
}

export { SectionHeading };
