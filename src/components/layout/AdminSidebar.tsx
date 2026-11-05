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
  className = "",
  mobileOpen = false,
  onCloseMobile,
}: AdminSidebarProps) {
  const [shouldRenderMobile, setShouldRenderMobile] = useState(mobileOpen);
  const [isClosingMobile, setIsClosingMobile] = useState(false);

  // Smooth mobile drawer lifecycle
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

  // Prevent background scrolling and handle Escape key when mobile sidebar is open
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
        const commonClasses = `flex min-h-[42px] items-center gap-3 rounded-xl px-3.5 text-xs font-semibold transition-all cursor-pointer text-left ${
          isActive
            ? "bg-primary-50 text-primary-700 font-bold shadow-xs dark:bg-primary-950/60 dark:text-primary-300"
            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800/60 dark:hover:text-slate-200"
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

  return (
    <>
      {/* Desktop Sidebar (visible on md and up) */}
      <aside
        className={`sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white p-5 transition-colors dark:border-slate-800 dark:bg-slate-900 md:flex ${className}`}
      >
        <div className="mb-6 px-1">
          <Brand />
        </div>

        {headerSlot && <div className="mb-5">{headerSlot}</div>}

        <div className="flex-1 overflow-y-auto">
          {renderNavLinks(false)}
        </div>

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

      {/* Mobile Drawer (visible on mobile when mobileOpen is true or animating out) */}
      {shouldRenderMobile && (
        <div className="fixed inset-0 z-50 md:hidden" aria-modal="true" role="dialog">
          {/* Backdrop overlay */}
          <div
            className={`fixed inset-0 bg-slate-950/60 backdrop-blur-xs ${
              isClosingMobile ? "animate-sidebar-backdrop-out" : "animate-sidebar-backdrop-in"
            }`}
            onClick={() => {
              if (!isClosingMobile) onCloseMobile?.();
            }}
            aria-hidden="true"
          />

          {/* Drawer container */}
          <div
            className={`fixed inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 ${
              isClosingMobile ? "animate-sidebar-slide-out" : "animate-sidebar-slide-in"
            }`}
          >
            <div className="mb-6 flex items-center justify-between px-1">
              <Brand />
              <button
                type="button"
                onClick={onCloseMobile}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-100 cursor-pointer dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 transition-colors"
                aria-label="Close navigation"
              >
                <Icon name="x" size={18} />
              </button>
            </div>

            {headerSlot && <div className="mb-5">{headerSlot}</div>}

            <div className="flex-1 overflow-y-auto">
              {renderNavLinks(true)}
            </div>

            {footerLink && (
              <div className="mt-auto border-t border-slate-200 pt-4 dark:border-slate-800">
                <Link
                  href={footerLink.href}
                  onClick={onCloseMobile}
                  className="flex items-center gap-2 text-xs font-medium text-slate-500 transition-colors hover:text-primary-700 dark:text-slate-400 dark:hover:text-primary-300"
                >
                  <Icon name={footerLink.icon || "arrow"} size={17} />
                  <span>{footerLink.label}</span>
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

export { AdminSidebar };
