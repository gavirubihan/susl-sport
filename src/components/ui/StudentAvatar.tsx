export type StudentAvatarProps = {
  initials?: string;
  size?: "small" | "medium" | "large";
  className?: string;
};

export default function StudentAvatar({
  initials = "KP",
  size = "medium",
  className = "",
}: StudentAvatarProps) {
  const sizeClasses = {
    small: "h-8 w-8 text-[11px]",
    medium: "h-11 w-11 text-xs",
    large: "h-20 w-20 text-xl font-extrabold",
  };

  return (
    <span
      className={`inline-grid shrink-0 place-items-center rounded-full border border-primary-200/80 bg-primary-50 font-bold text-primary-700 select-none dark:border-primary-900/60 dark:bg-primary-950/60 dark:text-primary-300 ${sizeClasses[size]} ${className}`}
    >
      {initials}
    </span>
  );
}

export { StudentAvatar };
