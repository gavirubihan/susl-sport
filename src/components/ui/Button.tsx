import { type ButtonHTMLAttributes, type ReactNode } from "react";

export type ButtonVariant = "primary" | "ghost" | "light" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  children: ReactNode;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
};

export default function Button({
  children,
  variant = "primary",
  size = "md",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  const baseClasses =
    "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-all duration-150 active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950";

  const sizeClasses: Record<ButtonSize, string> = {
    sm: "min-h-[34px] px-3 py-1.5 text-xs",
    md: "min-h-[42px] px-4 py-2 text-sm",
    lg: "min-h-[48px] px-6 py-2.5 text-base",
  };

  const variantClasses: Record<ButtonVariant, string> = {
    primary:
      "border border-primary-700 bg-primary-700 text-white shadow-sm hover:-translate-y-px hover:bg-primary-800 hover:border-primary-800 dark:bg-primary-600 dark:border-primary-600 dark:hover:bg-primary-700",
    ghost:
      "border border-slate-200 bg-white text-slate-800 hover:-translate-y-px hover:border-primary-300 hover:text-primary-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-primary-700 dark:hover:text-primary-400",
    light:
      "border border-transparent bg-white text-primary-900 shadow-sm hover:-translate-y-px hover:bg-slate-100 dark:bg-slate-100 dark:text-primary-950",
    danger:
      "border border-red-600 bg-red-600 text-white shadow-sm hover:-translate-y-px hover:bg-red-700 hover:border-red-700 dark:bg-red-700 dark:border-red-700 dark:hover:bg-red-800",
  };

  return (
    <button
      type={type}
      className={`${baseClasses} ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export { Button };
