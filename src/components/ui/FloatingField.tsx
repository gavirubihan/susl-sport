"use client";

import { type InputHTMLAttributes, type ReactNode } from "react";
import Icon from "../icons/Icon";

export type FloatingFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  helper?: string;
  error?: string;
  valid?: boolean;
  prefix?: string;
  action?: ReactNode;
};

export default function FloatingField({
  id,
  label,
  helper,
  error,
  valid,
  prefix,
  action,
  className = "",
  required,
  ...props
}: FloatingFieldProps) {
  const hasError = Boolean(error);
  const isValid = Boolean(valid);
  const hasMessage = Boolean(error || helper);
  const messageId = `${id}-message`;

  return (
    <div className={`group relative w-full ${className}`}>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-sm font-medium text-slate-500 dark:text-slate-400">
            {prefix}
          </span>
        )}
        <input
          id={id}
          aria-invalid={hasError || undefined}
          aria-describedby={hasMessage ? messageId : undefined}
          aria-required={required || undefined}
          required={required}
          className={`h-12 w-full rounded-lg border-0 bg-white px-3 py-2 text-base text-slate-900 transition-colors duration-150 placeholder:text-slate-400 focus:outline-none disabled:cursor-not-allowed disabled:text-slate-400 md:text-sm dark:bg-slate-800 dark:text-slate-100 dark:disabled:text-slate-500 ${
            prefix ? "pl-12" : ""
          } ${action ? "pr-12" : valid ? "pr-10" : "pr-3"} ${
            hasError
              ? "text-red-900 focus:ring-2 focus:ring-red-600/20 dark:text-red-100"
              : isValid
              ? "focus:ring-2 focus:ring-green-600/20"
              : "focus:ring-2 focus:ring-primary-700/20 dark:focus:ring-primary-500/25"
          }`}
          {...props}
        />
        <fieldset
          aria-hidden="true"
          className={`pointer-events-none absolute -top-[6px] right-0 bottom-0 left-0 m-0 min-w-0 rounded-lg border pl-[7px] pr-2 pb-0 pt-0 transition-colors duration-150 ${
            hasError
              ? "border-red-600 dark:border-red-500"
              : isValid
              ? "border-green-600 dark:border-green-500"
              : "border-slate-200 group-hover:border-slate-300 group-focus-within:border-primary-700 dark:border-slate-700 dark:group-hover:border-slate-600 dark:group-focus-within:border-primary-500"
          }`}
        >
          <legend className="invisible block h-[12px] max-w-full overflow-hidden whitespace-nowrap p-0 px-1 text-xs font-semibold leading-none">
            <span>
              {label}
              {required ? " *" : ""}
            </span>
          </legend>
        </fieldset>
        <label
          htmlFor={id}
          className={`pointer-events-none absolute -top-[8px] left-2 bg-transparent px-1 text-xs font-semibold leading-none whitespace-nowrap transition-colors ${
            hasError
              ? "text-red-600 dark:text-red-400"
              : isValid
              ? "text-green-600 dark:text-green-400"
              : "text-slate-600 group-focus-within:text-primary-700 dark:text-slate-300 dark:group-focus-within:text-primary-400"
          }`}
        >
          {label}
          {required && (
            <span aria-hidden="true" className="ml-0.5 text-red-600 dark:text-red-400">
              *
            </span>
          )}
        </label>
        {isValid && (
          <span
            aria-hidden="true"
            className={`absolute top-1/2 -translate-y-1/2 text-green-600 dark:text-green-400 ${
              action ? "right-12" : "right-3"
            }`}
          >
            <Icon name="check" size={16} />
          </span>
        )}
        {action && (
          <div className="absolute right-1 top-1/2 flex -translate-y-1/2 items-center justify-center">
            {action}
          </div>
        )}
      </div>
      {hasMessage && (
        <span
          id={messageId}
          role={hasError ? "alert" : undefined}
          className={`mt-1 block px-1 text-xs leading-snug ${
            hasError
              ? "text-red-600 dark:text-red-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          {error || helper}
        </span>
      )}
    </div>
  );
}

export { FloatingField };
