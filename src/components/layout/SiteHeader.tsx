"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Brand from "./Brand";
import Icon from "../icons/Icon";
import StudentAvatar from "../ui/StudentAvatar";
import { useTheme } from "../ThemeProvider";
import { useAuth } from "@/hooks/useAuth";
import { getInitials } from "@/lib/utils/sportIcon";

export type SiteHeaderProps = {
  dark?: boolean;
  onToggleDark?: () => void;
};

export default function SiteHeader({
  dark: propsDark,
  onToggleDark: propsOnToggleDark,
}: SiteHeaderProps = {}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const accountRef = useRef<HTMLDivElement | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const theme = useTheme();
  const { user, loading, isAuthenticated, role, sportIds, isSportAdmin, isSuperAdmin, logout } =
    useAuth();

  const dark = propsDark !== undefined ? propsDark : theme.dark;
  const onToggleDark = propsOnToggleDark || theme.toggleDark;

  const isSportsActive = pathname?.startsWith("/sports");
  const isEventsActive = pathname === "/events" || pathname?.includes("#events");
  const isLoginActive = pathname === "/login";
  const isProfileActive = pathname?.startsWith("/profile");
  const isAdminActive = pathname?.startsWith("/admin");

  useEffect(() => {
    if (!accountOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setAccountOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAccountOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountOpen]);

  const handleLogout = async () => {
    setMenuOpen(false);
    setAccountOpen(false);
    await logout();
    router.push("/");
  };

  const displayName =
    user?.displayName || user?.indexNo || (isSuperAdmin ? "Super Admin" : "Student");
  const roleLabel = isSuperAdmin
    ? "Super Administrator"
    : isSportAdmin
    ? "Sport Administrator"
    : "Student";

  return (
    <header className="sticky top-0 z-50 h-[72px] border-b border-slate-200/80 bg-white/90 backdrop-blur-md transition-colors sm:h-[76px] dark:border-slate-800/80 dark:bg-slate-950/90">
      <div className="mx-auto flex h-full w-[min(1200px,calc(100%-48px))] items-center justify-between max-[720px]:w-[min(100%-32px,1200px)]">
        <Brand />

        {/* Right side: Desktop Nav + Utility Controls + Mobile Menu Trigger */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 text-sm font-medium text-slate-600 md:flex dark:text-slate-300"
          >
            <Link
              className={`rounded-lg px-3 py-2 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:hover:bg-slate-800/70 dark:hover:text-white ${
                isSportsActive
                  ? "bg-primary-50/70 font-semibold text-primary-700 dark:bg-primary-950/50 dark:text-primary-400"
                  : ""
              }`}
              href="/sports"
            >
              Sports
            </Link>
            <Link
              className={`rounded-lg px-3 py-2 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:hover:bg-slate-800/70 dark:hover:text-white ${
                isEventsActive
                  ? "bg-primary-50/70 font-semibold text-primary-700 dark:bg-primary-950/50 dark:text-primary-400"
                  : ""
              }`}
              href="/#events"
            >
              Events
            </Link>

            {!loading && isAuthenticated && isSuperAdmin && (
              <Link
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 ${
                  isAdminActive
                    ? "bg-primary-100 font-semibold text-primary-800 dark:bg-primary-950 dark:text-primary-300"
                    : "bg-primary-50 font-semibold text-primary-700 hover:bg-primary-100 dark:bg-primary-950/60 dark:text-primary-300 dark:hover:bg-primary-950"
                }`}
                href="/admin"
              >
                <Icon name="shield" size={15} />
                <span>Admin Panel</span>
              </Link>
            )}

            {!loading && isAuthenticated && isSportAdmin && sportIds.length > 0 && (
              <Link
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 ${
                  isAdminActive
                    ? "bg-primary-100 font-semibold text-primary-800 dark:bg-primary-950 dark:text-primary-300"
                    : "bg-primary-50 font-semibold text-primary-700 hover:bg-primary-100 dark:bg-primary-950/60 dark:text-primary-300 dark:hover:bg-primary-950"
                }`}
                href="/profile?tab=manage"
              >
                <Icon name="shield" size={15} />
                <span>Manage Sport</span>
              </Link>
            )}
          </nav>

          {/* Subtle divider */}
          <span
            aria-hidden="true"
            className="hidden h-5 w-px bg-slate-200 md:block dark:bg-slate-800"
          />

          {/* Dark mode toggle */}
          {onToggleDark && (
            <button
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              title={dark ? "Switch to light mode" : "Switch to dark mode"}
              className="grid h-10 w-10 cursor-pointer place-items-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
              onClick={onToggleDark}
              type="button"
            >
              <Icon name={dark ? "sun" : "moon"} size={18} />
            </button>
          )}

          {/* Desktop Auth Actions */}
          <div className="hidden items-center gap-2 md:flex">
            {!loading && isAuthenticated ? (
              <div className="relative" ref={accountRef}>
                <button
                  type="button"
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  onClick={() => setAccountOpen((prev) => !prev)}
                  className={`flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 ${
                    accountOpen
                      ? "border-primary-300 bg-primary-50/40 dark:border-primary-800 dark:bg-primary-950/30"
                      : "border-slate-200/80 bg-white hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                  }`}
                >
                  {isSuperAdmin ? (
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-700 text-[10px] font-bold text-white">
                      {getInitials(displayName)}
                    </span>
                  ) : (
                    <StudentAvatar name={displayName} size="small" className="h-7 w-7 text-[10px]" />
                  )}
                  <span className="max-w-[120px] truncate text-xs font-semibold text-slate-800 dark:text-slate-100">
                    {displayName}
                  </span>
                  <Icon
                    name="chevron"
                    size={13}
                    className={`text-slate-400 transition-transform duration-150 ${
                      accountOpen ? "-rotate-90" : "rotate-90"
                    }`}
                  />
                </button>

                {accountOpen && (
                  <div
                    role="menu"
                    aria-label="Account menu"
                    className="absolute right-0 top-[calc(100%+8px)] z-50 w-60 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl ring-1 ring-slate-950/5 dark:border-slate-800 dark:bg-slate-900 dark:ring-white/5"
                  >
                    <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
                      <strong className="block truncate text-xs font-bold text-slate-900 dark:text-white">
                        {displayName}
                      </strong>
                      <span
                        className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold leading-none ${
                          isSuperAdmin
                            ? "bg-primary-100 text-primary-800 dark:bg-primary-950 dark:text-primary-300"
                            : "bg-slate-200/80 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
                        }`}
                      >
                        {roleLabel}
                      </span>
                    </div>

                    <div className="p-1.5">
                      {isSuperAdmin && (
                        <Link
                          href="/admin"
                          role="menuitem"
                          onClick={() => setAccountOpen(false)}
                          className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <Icon name="shield" size={15} className="text-slate-400" />
                          <span>Admin Console</span>
                        </Link>
                      )}
                      {role === "student" && (
                        <>
                          <Link
                            href="/profile"
                            role="menuitem"
                            onClick={() => setAccountOpen(false)}
                            className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <Icon name="people" size={15} className="text-slate-400" />
                            <span>My Profile</span>
                          </Link>
                          {isSportAdmin && sportIds.length > 0 && (
                            <>
                              <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                              <span className="block px-3 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                                Sport Administration
                              </span>
                              <Link
                                href="/profile?tab=manage"
                                role="menuitem"
                                onClick={() => setAccountOpen(false)}
                                className="flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-50 dark:text-primary-300 dark:hover:bg-primary-950/50"
                              >
                                <span className="flex items-center gap-2.5">
                                  <Icon name="shield" size={15} />
                                  <span>Manage Sport</span>
                                </span>
                                {sportIds.length > 1 && (
                                  <span className="rounded-full bg-primary-100 px-1.5 py-0.5 text-[10px] font-bold leading-none text-primary-800 dark:bg-primary-950 dark:text-primary-300">
                                    {sportIds.length}
                                  </span>
                                )}
                              </Link>
                            </>
                          )}
                        </>
                      )}
                    </div>

                    <div className="border-t border-slate-100 p-1.5 dark:border-slate-800">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => void handleLogout()}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                      >
                        <Icon name="logout" size={15} />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link
                  className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:hover:bg-slate-800 dark:hover:text-white ${
                    isLoginActive ? "text-primary-700 dark:text-primary-400" : "text-slate-700 dark:text-slate-200"
                  }`}
                  href="/login"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary-700 px-4 text-sm font-semibold text-white shadow-xs transition-all hover:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 active:scale-[0.98]"
                >
                  <span>Register</span>
                  <Icon name="arrow" size={15} />
                </Link>
              </>
            )}
          </div>

          {/* Mobile hamburger button */}
          <button
            aria-expanded={menuOpen}
            aria-label="Toggle navigation"
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-xl border border-slate-200/80 bg-white text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 md:hidden dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            onClick={() => setMenuOpen((prev) => !prev)}
            type="button"
          >
            <Icon name={menuOpen ? "x" : "menu"} size={18} />
          </button>
        </div>
      </div>

      {/* Mobile Navigation Dropdown */}
      {menuOpen && (
        <nav
          aria-label="Mobile navigation"
          className="absolute left-0 right-0 top-full flex flex-col gap-1.5 border-b border-slate-200 bg-white p-4 shadow-xl transition-all md:hidden dark:border-slate-800 dark:bg-slate-900"
        >
          <Link
            className={`rounded-xl p-3 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 ${
              isSportsActive
                ? "bg-primary-50/70 font-bold text-primary-700 dark:bg-primary-950/40 dark:text-primary-400"
                : "text-slate-700 dark:text-slate-200"
            }`}
            href="/sports"
            onClick={() => setMenuOpen(false)}
          >
            Sports
          </Link>
          <Link
            className={`rounded-xl p-3 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 ${
              isEventsActive
                ? "bg-primary-50/70 font-bold text-primary-700 dark:bg-primary-950/40 dark:text-primary-400"
                : "text-slate-700 dark:text-slate-200"
            }`}
            href="/#events"
            onClick={() => setMenuOpen(false)}
          >
            Events
          </Link>

          <div className="my-1 border-t border-slate-100 dark:border-slate-800" />

          {!loading && isAuthenticated ? (
            <>
              {isSuperAdmin && (
                <Link
                  className={`rounded-xl p-3 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 ${
                    isAdminActive
                      ? "bg-primary-50/70 font-bold text-primary-700 dark:bg-primary-950/40 dark:text-primary-400"
                      : "text-slate-700 dark:text-slate-200"
                  }`}
                  href="/admin"
                  onClick={() => setMenuOpen(false)}
                >
                  Admin Panel
                </Link>
              )}
              {role === "student" && (
                <>
                  <Link
                    className={`rounded-xl p-3 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 ${
                      isProfileActive
                        ? "bg-primary-50/70 font-bold text-primary-700 dark:bg-primary-950/40 dark:text-primary-400"
                        : "text-slate-700 dark:text-slate-200"
                    }`}
                    href="/profile"
                    onClick={() => setMenuOpen(false)}
                  >
                    My Profile
                  </Link>
                  {isSportAdmin && sportIds.length > 0 && (
                    <Link
                      className="flex items-center justify-between gap-2 rounded-xl bg-primary-50/70 p-3 text-sm font-semibold text-primary-700 hover:bg-primary-100 dark:bg-primary-950/40 dark:text-primary-300 dark:hover:bg-primary-950/70"
                      href="/profile?tab=manage"
                      onClick={() => setMenuOpen(false)}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon name="shield" size={16} />
                        <span>Manage Sport</span>
                      </span>
                      {sportIds.length > 1 && (
                        <span className="rounded-full bg-primary-100 px-2 py-0.5 text-[11px] font-bold text-primary-800 dark:bg-primary-950 dark:text-primary-300">
                          {sportIds.length}
                        </span>
                      )}
                    </Link>
                  )}
                </>
              )}
              <button
                onClick={() => void handleLogout()}
                type="button"
                className="mt-1 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50/60 py-2.5 text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-400"
              >
                <Icon name="logout" size={16} />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <Link
                className={`rounded-xl p-3 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 ${
                  isLoginActive
                    ? "bg-primary-50/70 font-bold text-primary-700 dark:bg-primary-950/40 dark:text-primary-400"
                    : "text-slate-700 dark:text-slate-200"
                }`}
                href="/login"
                onClick={() => setMenuOpen(false)}
              >
                Log in
              </Link>
              <Link
                href="/register"
                onClick={() => setMenuOpen(false)}
                className="mt-1 inline-flex items-center justify-center gap-2 rounded-xl bg-primary-700 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary-800"
              >
                <span>Register</span>
                <Icon name="arrow" size={16} />
              </Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
}

export { SiteHeader };
