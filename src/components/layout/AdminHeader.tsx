"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Icon, { type IconName } from "@/components/icons/Icon";
import StudentAvatar from "@/components/ui/StudentAvatar";
import { Skeleton } from "@/components/ui/Skeleton";
import { useTheme } from "@/components/ThemeProvider";
import { getInitials } from "@/lib/utils/sportIcon";

export type AdminBreadcrumbItem = {
  label: string;
  href?: string;
};

export type AdminHeaderMenuLink = {
  label: string;
  href: string;
  icon: IconName;
};

export type AdminHeaderProps = {
  breadcrumbs: AdminBreadcrumbItem[];
  statusBadge?: { label: string; tone: "success" | "neutral" };
  quickAction?: { label: string; href: string };
  userName: string;
  userSubtitle?: string;
  roleLabel: string;
  isSuperAdmin: boolean;
  loadingUser?: boolean;
  photoURL?: string | null;
  menuLinks?: AdminHeaderMenuLink[];
  onOpenMobileMenu: () => void;
  onLogout: () => Promise<void> | void;
};

export default function AdminHeader({
  breadcrumbs,
  statusBadge,
  quickAction,
  userName,
  userSubtitle,
  roleLabel,
  isSuperAdmin,
  loadingUser = false,
  photoURL,
  menuLinks = [],
  onOpenMobileMenu,
  onLogout,
}: AdminHeaderProps) {
  const { dark, toggleDark } = useTheme();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuOpen]);

  const handleSignOut = async () => {
    setSigningOut(true);
    setMenuOpen(false);
    try {
      await onLogout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 h-16 shrink-0 border-b border-slate-200/80 bg-white/90 backdrop-blur-md transition-colors dark:border-slate-800/80 dark:bg-slate-900/90">
      <div className="flex h-full items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        {/* Left Zone: Mobile Trigger + Single-Line Breadcrumb + Status Badge */}
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-200/80 bg-white text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 pointer-coarse:size-11 lg:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Icon name="menu" size={19} />
          </button>

          <div className="flex min-w-0 items-center gap-2.5">
            {breadcrumbs.length > 0 && (
              <nav
                aria-label="Breadcrumb"
                className="flex min-w-0 items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400"
              >
                {breadcrumbs.map((item, idx) => {
                  const isLast = idx === breadcrumbs.length - 1;
                  return (
                    <span
                      key={`${item.label}-${idx}`}
                      className={`flex items-center gap-1.5 ${isLast ? "min-w-0" : "hidden sm:flex"}`}
                    >
                      {idx > 0 && (
                        <Icon
                          name="chevron"
                          size={13}
                          className="hidden shrink-0 text-slate-300 sm:block dark:text-slate-600"
                        />
                      )}
                      {item.href && !isLast ? (
                        <Link
                          href={item.href}
                          className={`truncate rounded-sm font-medium transition-colors hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:hover:text-primary-400 ${
                            idx === 0 && isSuperAdmin
                              ? "text-primary-700 dark:text-primary-400"
                              : ""
                          }`}
                        >
                          {item.label}
                        </Link>
                      ) : (
                        <span
                          className={`truncate ${
                            isLast
                              ? "font-semibold text-slate-900 dark:text-white"
                              : "font-medium"
                          }`}
                        >
                          {item.label}
                        </span>
                      )}
                    </span>
                  );
                })}
              </nav>
            )}

            {statusBadge && (
              <span
                className={`hidden shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold leading-none sm:inline-flex ${
                  statusBadge.tone === "success"
                    ? "border-emerald-200/80 bg-emerald-50 text-emerald-700 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300"
                    : "border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    statusBadge.tone === "success" ? "bg-emerald-500" : "bg-slate-400"
                  }`}
                />
                {statusBadge.label}
              </span>
            )}
          </div>
        </div>

        {/* Right Zone: Contextual Quick Link + Divider + Theme Toggle + Account Menu */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
          {quickAction && (
            <Link
              href={quickAction.href}
              className="hidden h-9 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 text-xs font-semibold text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 lg:inline-flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              <span>{quickAction.label}</span>
              <Icon name="external-link" size={14} className="text-slate-400" />
            </Link>
          )}

          {quickAction && (
            <span
              aria-hidden="true"
              className="hidden h-5 w-px bg-slate-200 lg:block dark:bg-slate-800"
            />
          )}

          <button
            type="button"
            onClick={toggleDark}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            title={dark ? "Switch to light mode" : "Switch to dark mode"}
            className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Icon name={dark ? "sun" : "moon"} size={18} />
          </button>

          {/* Unified Account Dropdown */}
          {loadingUser ? (
            <div
              aria-busy="true"
              aria-label="Loading account"
              className="flex h-10 items-center gap-2.5 px-1.5 sm:pl-2 sm:pr-2.5"
            >
              <Skeleton className="size-8 rounded-full" />
              <div className="hidden space-y-1.5 sm:block">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-2.5 w-16" />
              </div>
            </div>
          ) : (
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              onClick={() => setMenuOpen((prev) => !prev)}
              className={`flex h-10 cursor-pointer items-center gap-2.5 rounded-xl border px-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 sm:pl-2 sm:pr-2.5 ${
                menuOpen
                  ? "border-primary-300 bg-primary-50/40 dark:border-primary-800 dark:bg-primary-950/30"
                  : "border-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-800 dark:hover:bg-slate-800/70"
              }`}
            >
              {isSuperAdmin ? (
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-700 text-xs font-bold text-white ring-2 ring-white dark:ring-slate-900">
                  {getInitials(userName)}
                </span>
              ) : (
                <StudentAvatar name={userName} photoURL={photoURL} size="small" />
              )}

              <div className="hidden text-left sm:block">
                <strong className="block max-w-[160px] truncate text-xs font-semibold leading-tight text-slate-900 dark:text-white">
                  {userName}
                </strong>
                <span
                  className={`block text-xs leading-tight ${
                    isSuperAdmin
                      ? "font-semibold text-primary-700 dark:text-primary-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {roleLabel}
                </span>
              </div>

              <Icon
                name="chevron"
                size={14}
                className={`hidden text-slate-400 transition-transform duration-150 sm:block ${
                  menuOpen ? "-rotate-90" : "rotate-90"
                }`}
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                aria-label="Account menu"
                className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 origin-top-right overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl ring-1 ring-slate-950/5 dark:border-slate-800 dark:bg-slate-900 dark:ring-white/5"
              >
                {/* Account Summary */}
                <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="flex items-center gap-3">
                    {isSuperAdmin ? (
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-700 text-xs font-bold text-white">
                        {getInitials(userName)}
                      </span>
                    ) : (
                      <StudentAvatar name={userName} photoURL={photoURL} size="medium" />
                    )}
                    <div className="min-w-0 flex-1">
                      <strong className="block truncate text-xs font-bold text-slate-900 dark:text-white">
                        {userName}
                      </strong>
                      {userSubtitle && (
                        <span className="block truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                          {userSubtitle}
                        </span>
                      )}
                      <span
                        className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-xs font-semibold leading-none ${
                          isSuperAdmin
                            ? "bg-primary-100 text-primary-800 dark:bg-primary-950 dark:text-primary-300"
                            : "bg-slate-200/80 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {roleLabel}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Contextual Links */}
                {menuLinks.length > 0 && (
                  <div className="p-1.5">
                    {menuLinks.map((item) => (
                      <Link
                        key={`${item.href}-${item.label}`}
                        href={item.href}
                        role="menuitem"
                        onClick={() => setMenuOpen(false)}
                        className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:bg-slate-100 focus-visible:outline-none dark:text-slate-200 dark:hover:bg-slate-800 dark:hover:text-white"
                      >
                        <Icon name={item.icon} size={15} className="text-slate-400" />
                        <span>{item.label}</span>
                      </Link>
                    ))}
                  </div>
                )}

                {/* Sign Out */}
                <div className="border-t border-slate-100 p-1.5 dark:border-slate-800">
                  <button
                    type="button"
                    role="menuitem"
                    disabled={signingOut}
                    onClick={() => void handleSignOut()}
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 focus-visible:bg-rose-50 focus-visible:outline-none disabled:opacity-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Icon name="logout" size={15} />
                    <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
          )}
        </div>
      </div>
    </header>
  );
}

export { AdminHeader };
