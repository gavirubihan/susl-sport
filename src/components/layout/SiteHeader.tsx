"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Brand from "./Brand";
import Icon from "../icons/Icon";
import { useTheme } from "../ThemeProvider";

export type SiteHeaderProps = {
  dark?: boolean;
  onToggleDark?: () => void;
};

export default function SiteHeader({ dark: propsDark, onToggleDark: propsOnToggleDark }: SiteHeaderProps = {}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();
  const theme = useTheme();
  const dark = propsDark !== undefined ? propsDark : theme.dark;
  const onToggleDark = propsOnToggleDark || theme.toggleDark;

  const isSportsActive = pathname?.startsWith("/sports");
  const isEventsActive = pathname === "/events" || pathname?.includes("#events");
  const isLoginActive = pathname === "/login";

  return (
    <header className="sticky top-0 z-50 h-[72px] sm:h-20 border-b border-slate-100 bg-white transition-colors dark:border-slate-800/80 dark:bg-slate-950">
      <div className="mx-auto flex h-full w-[min(1200px,calc(100%-48px))] items-center justify-between max-[720px]:w-[min(100%-32px,1200px)]">
        <Brand />

        {/* Right side items: Desktop Nav + Dark Mode Toggle + Mobile Menu Trigger */}
        <div className="flex items-center gap-3.5 sm:gap-5">
          {/* Desktop Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-7 lg:gap-8 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex"
          >
            <Link
              className={`transition-colors hover:text-primary-700 dark:hover:text-white ${
                isSportsActive ? "font-semibold text-primary-700 dark:text-primary-400" : ""
              }`}
              href="/sports"
            >
              Sports
            </Link>
            <Link
              className={`transition-colors hover:text-primary-700 dark:hover:text-white ${
                isEventsActive ? "font-semibold text-primary-700 dark:text-primary-400" : ""
              }`}
              href="/#events"
            >
              Events
            </Link>
            <Link
              className={`transition-colors hover:text-primary-700 dark:hover:text-white ${
                isLoginActive ? "font-semibold text-primary-700 dark:text-primary-400" : ""
              }`}
              href="/login"
            >
              Login
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition-all hover:bg-primary-800 active:scale-[0.98]"
            >
              <span>Register</span>
              <Icon name="arrow" size={15} />
            </Link>
          </nav>

          {/* Dark mode toggle */}
          {onToggleDark && (
            <button
              aria-label="Toggle dark mode"
              className="grid h-10 w-10 cursor-pointer place-items-center rounded-xl border border-slate-200 bg-transparent text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-900"
              onClick={onToggleDark}
              type="button"
            >
              <Icon name={dark ? "sun" : "moon"} size={17} />
            </button>
          )}

          {/* Mobile hamburger button */}
          <button
            aria-expanded={menuOpen}
            aria-label="Toggle navigation"
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-xl border border-slate-200 bg-transparent text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-900 md:hidden"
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
          className="absolute left-0 right-0 top-full flex flex-col gap-2 border-b border-slate-200 bg-white p-5 shadow-xl transition-all dark:border-slate-800 dark:bg-slate-900 md:hidden"
        >
          <Link
            className={`rounded-lg p-3 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 ${
              isSportsActive ? "font-bold text-primary-700 dark:text-primary-400" : "text-slate-700 dark:text-slate-200"
            }`}
            href="/sports"
            onClick={() => setMenuOpen(false)}
          >
            Sports
          </Link>
          <Link
            className={`rounded-lg p-3 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 ${
              isEventsActive ? "font-bold text-primary-700 dark:text-primary-400" : "text-slate-700 dark:text-slate-200"
            }`}
            href="/#events"
            onClick={() => setMenuOpen(false)}
          >
            Events
          </Link>
          <Link
            className={`rounded-lg p-3 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 ${
              isLoginActive ? "font-bold text-primary-700 dark:text-primary-400" : "text-slate-700 dark:text-slate-200"
            }`}
            href="/login"
            onClick={() => setMenuOpen(false)}
          >
            Login
          </Link>
          <Link
            href="/register"
            onClick={() => setMenuOpen(false)}
            className="mt-2 inline-flex items-center justify-center gap-2 rounded-xl bg-primary-700 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-primary-800"
          >
            <span>Register</span>
            <Icon name="arrow" size={16} />
          </Link>
        </nav>
      )}
    </header>
  );
}

export { SiteHeader };

