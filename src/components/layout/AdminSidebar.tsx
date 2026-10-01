"use client";

import { type ReactNode } from "react";
import Link from "next/link";
import Brand from "./Brand";
import Icon, { type IconName } from "../icons/Icon";

export type AdminNavItem = {
  label: string;
  icon: IconName;
  href?: string;
};

export type AdminSidebarProps = {
  headerSlot?: ReactNode;
  navItems: AdminNavItem[];
  activeSection?: string;
  onSelectSection?: (label: string) => void;
  navAriaLabel?: string;
  footerLink?: {
    href: string;
    label: string;
    icon?: IconName;
  };
  className?: string;
};

export default function AdminSidebar({
  headerSlot,
  navItems,
  activeSection,
  onSelectSection,
  navAriaLabel = "Administration navigation",
  footerLink = { href: "/", label: "Public portal", icon: "arrow" },
  className = "",
}: AdminSidebarProps) {
  return (
    <aside
      className={`sticky top-0 flex h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white p-5 transition-colors dark:border-slate-800 dark:bg-slate-900 ${className}`}
    >
      <div className="mb-6 px-1">
        <Brand />
      </div>

      {headerSlot && <div className="mb-5">{headerSlot}</div>}

      <nav aria-label={navAriaLabel} className="flex flex-col gap-1">
        {navItems.map((item) => {
          const isActive = activeSection === item.label;
          const commonClasses = `flex min-h-[40px] items-center gap-3 rounded-lg px-3 text-xs font-semibold transition-all cursor-pointer text-left ${
            isActive
              ? "bg-primary-50 text-primary-700 shadow-xs dark:bg-primary-950/60 dark:text-primary-300"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200"
          }`;

          if (item.href) {
            return (
              <Link
                key={item.label}
                href={item.href}
                className={commonClasses}
                onClick={() => onSelectSection?.(item.label)}
              >
                <Icon name={item.icon} size={18} />
                <span>{item.label}</span>
              </Link>
            );
          }

          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onSelectSection?.(item.label)}
              className={commonClasses}
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {footerLink && (
        <div className="mt-auto border-t border-slate-200 pt-4 dark:border-slate-800">
          <Link
            href={footerLink.href}
            className="flex items-center gap-2 text-xs font-medium text-slate-500 transition-colors hover:text-primary-700 dark:text-slate-400 dark:hover:text-primary-300"
          >
            <Icon name={footerLink.icon || "arrow"} size={17} />
            <span>{footerLink.label}</span>
          </Link>
        </div>
      )}
    </aside>
  );
}

export { AdminSidebar };
