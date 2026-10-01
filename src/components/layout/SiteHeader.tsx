"use client";

import { useState } from "react";
import Link from "next/link";
import Brand from "./Brand";
import Icon from "../icons/Icon";
import Button from "../ui/Button";
import { useTheme } from "../ThemeProvider";

export type SiteHeaderProps = {
  dark?: boolean;
  onToggleDark?: () => void;
};

export default function SiteHeader({ dark: propsDark, onToggleDark: propsOnToggleDark }: SiteHeaderProps = {}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const theme = useTheme();
  const dark = propsDark !== undefined ? propsDark : theme.dark;
  const onToggleDark = propsOnToggleDark || theme.toggleDark;

  return (
    <header className="sticky top-0 z-50 h-16 border-b border-slate-200/80 bg-white/90 backdrop-blur-md transition-colors dark:border-slate-800/80 dark:bg-slate-900/90 max-[720px]:h-[60px]">
      <div className="mx-auto flex h-full w-[min(1200px,calc(100%-48px))] items-center justify-between max-[720px]:w-[min(100%-32px,1200px)]">
        <Brand />

        {/* Desktop Navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-8 text-sm font-medium text-slate-600 dark:text-slate-300 md:flex"
        >
          <Link className="transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/sports">
            Sports
          </Link>
          <Link className="transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/#events">
            Events
          </Link>
          <Link className="transition-colors hover:text-primary-700 dark:hover:text-primary-400" href="/login">
            Login
          </Link>
          <Link href="/register">
            <Button variant="primary" size="sm" className="ml-2 gap-1.5 shadow-sm">
              <span>Register</span>
              <Icon name="arrow" size={16} />
            </Button>
          </Link>
        </nav>

        {/* Mobile Navigation Dropdown */}
        {menuOpen && (
          <nav
            aria-label="Mobile navigation"
            className="absolute left-0 right-0 top-[60px] flex flex-col gap-2 border-b border-slate-200 bg-white p-5 shadow-xl transition-all dark:border-slate-800 dark:bg-slate-900 md:hidden"
          >
            <Link
              className="rounded-lg p-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              href="/sports"
              onClick={() => setMenuOpen(false)}
            >
              Sports
            </Link>
            <Link
              className="rounded-lg p-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              href="/#events"
              onClick={() => setMenuOpen(false)}
            >
              Events
            </Link>
            <Link
              className="rounded-lg p-3 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
              href="/login"
              onClick={() => setMenuOpen(false)}
            >
              Login
            </Link>
            <Link
              href="/register"
              onClick={() => setMenuOpen(false)}
              className="mt-2"
            >
              <Button variant="primary" className="w-full justify-center">
                <span>Register</span>
                <Icon name="arrow" size={17} />
              </Button>
            </Link>
          </nav>
        )}

        {/* Action buttons (Dark toggle & Mobile menu) */}
        <div className="flex items-center gap-2">
          {onToggleDark && (
            <button
              aria-label="Toggle dark mode"
              className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-transparent text-slate-700 transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-primary-700 dark:hover:bg-primary-950/60 dark:hover:text-primary-300"
              onClick={onToggleDark}
              type="button"
            >
              <Icon name={dark ? "sun" : "moon"} size={18} />
            </button>
          )}

          <button
            aria-expanded={menuOpen}
            aria-label="Toggle navigation"
            className="grid h-9 w-9 cursor-pointer place-items-center rounded-lg border border-slate-200 bg-transparent text-slate-700 transition-colors hover:border-primary-300 hover:bg-primary-50 hover:text-primary-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-primary-700 dark:hover:bg-primary-950/60 dark:hover:text-primary-300 md:hidden"
            onClick={() => setMenuOpen((prev) => !prev)}
            type="button"
          >
            <Icon name={menuOpen ? "x" : "menu"} size={18} />
          </button>
        </div>
      </div>
    </header>
  );
}

export { SiteHeader };
