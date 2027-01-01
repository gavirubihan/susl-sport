"use client";

import { type ReactNode, useEffect, useState } from "react";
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
  footerSlot?: ReactNode;
  className?: string;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
};

export default function AdminSidebar({
  headerSlot,
  navItems,
  activeSection,
  onSelectSection,
  navAriaLabel = "Administration navigation",
  footerLink = { href: "/", label: "Public portal", icon: "arrow" },
  footerSlot,
  className = "",
  mobileOpen = false,
  onCloseMobile,
}: AdminSidebarProps) {
  const [shouldRenderMobile, setShouldRenderMobile] = useState(mobileOpen);
  const [isClosingMobile, setIsClosingMobile] = useState(false);

  useEffect(() => {
    if (mobileOpen) {
      setShouldRenderMobile(true);
      setIsClosingMobile(false);
    } else if (shouldRenderMobile) {
      setIsClosingMobile(true);
      const timer = window.setTimeout(() => {
        setShouldRenderMobile(false);
        setIsClosingMobile(false);
      }, 250);
      return () => window.clearTimeout(timer);
    }
  }, [mobileOpen, shouldRenderMobile]);

  useEffect(() => {
    if (!shouldRenderMobile) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isClosingMobile) {
        onCloseMobile?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [shouldRenderMobile, isClosingMobile, onCloseMobile]);

  const renderNavLinks = (isMobile = false) => (
    <nav aria-label={navAriaLabel} className="flex flex-col gap-1">
      {navItems.map((item) => {
        const isActive = activeSection === item.label;
        const commonClasses = `flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-semibold transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 ${
          isActive
            ? "bg-primary-50 text-primary-700 font-bold shadow-xs dark:bg-primary-950/60 dark:text-primary-300"
            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/60 dark:hover:text-slate-100"
        }`;

        if (item.href) {
          return (
            <Link
              key={item.label}
              href={item.href}
              className={commonClasses}
              onClick={() => {
                onSelectSection?.(item.label);
                if (isMobile) onCloseMobile?.();
              }}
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
            onClick={() => {
              onSelectSection?.(item.label);
              if (isMobile) onCloseMobile?.();
            }}
            className={commonClasses}
          >
            <Icon name={item.icon} size={18} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );

  const renderFooter = (isMobile = false) => {
    if (!footerSlot && !footerLink) return null;
    return (
      <div className="mt-auto space-y-2 border-t border-slate-200/80 pb-1 pt-3 dark:border-slate-800/80">
        {footerSlot}
        {footerLink && (
          <Link
            href={footerLink.href}
            onClick={isMobile ? onCloseMobile : undefined}
            className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-primary-300"
          >
            <Icon name={footerLink.icon || "arrow"} size={17} />
            <span>{footerLink.label}</span>
          </Link>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop Sidebar — permanent rail starts at lg (1024px) so tablets aren't squeezed */}
      <aside
        className={`sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-slate-200/80 bg-white transition-colors lg:flex dark:border-slate-800/80 dark:bg-slate-900 ${className}`}
      >
        <div className="flex h-16 shrink-0 items-center border-b border-slate-200/80 px-5 dark:border-slate-800/80">
          <Brand />
        </div>

        <div className="flex flex-1 flex-col overflow-hidden p-4">
          {headerSlot && <div className="mb-4">{headerSlot}</div>}

          <div className="flex-1 overflow-y-auto">{renderNavLinks(false)}</div>

          {renderFooter(false)}
        </div>
      </aside>

      {/* Mobile & Tablet Drawer */}
      {shouldRenderMobile && (
        <div
          className="fixed inset-0 z-[50] lg:hidden"
          aria-modal="true"
          aria-label="Navigation menu"
          role="dialog"
        >
          <div
            className={`fixed inset-0 bg-slate-950/60 backdrop-blur-xs ${
              isClosingMobile ? "animate-sidebar-backdrop-out" : "animate-sidebar-backdrop-in"
            }`}
            onClick={() => {
              if (!isClosingMobile) onCloseMobile?.();
            }}
            aria-hidden="true"
          />

          <div
            className={`fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-slate-200/80 bg-white shadow-2xl dark:border-slate-800/80 dark:bg-slate-900 ${
              isClosingMobile ? "animate-sidebar-slide-out" : "animate-sidebar-slide-in"
            }`}
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-slate-200/80 px-4 dark:border-slate-800/80">
              <Brand />
              <button
                type="button"
                onClick={onCloseMobile}
                className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 pointer-coarse:size-11 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                aria-label="Close navigation"
              >
                <Icon name="x" size={18} />
              </button>
            </div>

            <div className="flex flex-1 flex-col overflow-hidden p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {headerSlot && <div className="mb-4">{headerSlot}</div>}

              <div className="flex-1 overflow-y-auto">{renderNavLinks(true)}</div>

              {renderFooter(true)}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export { AdminSidebar };
