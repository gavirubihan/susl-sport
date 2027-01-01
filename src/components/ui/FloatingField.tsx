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
  ...props
}: FloatingFieldProps) {
  const hasError = Boolean(error);
  const isValid = Boolean(valid);

  return (
    <div className={`group relative w-full ${className}`}>
      <div className="relative">
        {prefix && (
          <span className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-xs font-medium text-slate-500 dark:text-slate-400">
            {prefix}
          </span>
        )}
        <input
          id={id}
          className={`h-12 w-full rounded-lg border-0 bg-white px-3 py-2 text-[13px] text-slate-900 transition-all duration-150 placeholder:text-slate-400 focus:outline-none dark:bg-slate-800 dark:text-slate-100 ${
            prefix ? "pl-11" : ""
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
          className={`pointer-events-none absolute -top-[5px] right-0 bottom-0 left-0 m-0 min-w-0 rounded-lg border pl-[7px] pr-2 pb-0 pt-0 transition-colors duration-150 ${
            hasError
              ? "border-red-600 dark:border-red-500"
              : isValid
              ? "border-green-600 dark:border-green-500"
              : "border-slate-200 group-hover:border-slate-300 group-focus-within:border-primary-700 dark:border-slate-700 dark:group-hover:border-slate-600 dark:group-focus-within:border-primary-500"
          }`}
        >
          <legend className="invisible block h-[10px] max-w-full overflow-hidden whitespace-nowrap p-0 px-1 text-[10px] font-semibold leading-none">
            <span>{label}</span>
          </legend>
        </fieldset>
        <label
          htmlFor={id}
          className={`pointer-events-none absolute -top-[7px] left-2 bg-transparent px-1 text-[10px] font-semibold leading-none whitespace-nowrap transition-colors ${
            hasError
              ? "text-red-600 dark:text-red-400"
              : isValid
              ? "text-green-600 dark:text-green-400"
              : "text-slate-500 group-focus-within:text-primary-700 dark:text-slate-400 dark:group-focus-within:text-primary-400"
          }`}
        >
          {label}
        </label>
        {isValid && (
          <span
            className={`absolute top-1/2 -translate-y-1/2 text-green-600 dark:text-green-400 ${
              action ? "right-11" : "right-3"
            }`}
          >
            <Icon name="check" size={16} />
          </span>
        )}
        {action && (
          <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center justify-center">
            {action}
          </div>
        )}
      </div>
      {(error || helper) && (
        <span
          className={`mt-1 block px-1 text-[11px] leading-tight ${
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
