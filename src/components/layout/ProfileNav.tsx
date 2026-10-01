"use client";

import { useState } from "react";
import Link from "next/link";
import Brand from "./Brand";
import Icon from "../icons/Icon";
import StudentAvatar from "../ui/StudentAvatar";

export type ProfileNavProps = {
  activeTab?: string;
  onSelectTab?: (tab: string) => void;
  userName?: string;
};

export default function ProfileNav({
  activeTab = "Registered Sports",
  onSelectTab,
  userName = "Kasun Perera",
}: ProfileNavProps) {
  const [avatarMenu, setAvatarMenu] = useState(false);

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-slate-200 bg-white transition-colors dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex h-full w-[min(1200px,calc(100%-48px))] items-center justify-between max-[720px]:w-[min(100%-32px,1200px)]">
        <Brand />

        <nav aria-label="Student navigation" className="hidden items-center gap-6 sm:flex">
          <Link
            className="text-xs font-semibold text-slate-600 transition-colors hover:text-primary-700 dark:text-slate-400 dark:hover:text-primary-300"
            href="/sports"
          >
            Sports
          </Link>
          <button
            className={`text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === "Registered Sports"
                ? "text-primary-700 dark:text-primary-400"
                : "text-slate-600 hover:text-primary-700 dark:text-slate-400 dark:hover:text-primary-300"
            }`}
            onClick={() => onSelectTab?.("Registered Sports")}
            type="button"
          >
            My Registrations
          </button>
          <button
            className={`text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === "Profile Details"
                ? "text-primary-700 dark:text-primary-400"
                : "text-slate-600 hover:text-primary-700 dark:text-slate-400 dark:hover:text-primary-300"
            }`}
            onClick={() => onSelectTab?.("Profile Details")}
            type="button"
          >
            Profile
          </button>
        </nav>

        <div className="relative">
          <button
            aria-expanded={avatarMenu}
            className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1 pr-3 text-xs font-semibold text-slate-800 transition-colors hover:border-slate-300 cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600"
            onClick={() => setAvatarMenu((open) => !open)}
            type="button"
          >
            <StudentAvatar size="small" />
            <span className="hidden sm:inline">{userName}</span>
            <Icon name="chevron" size={14} className="text-slate-400" />
          </button>

          {avatarMenu && (
            <div className="absolute right-0 top-12 z-50 flex w-44 flex-col rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl transition-all dark:border-slate-800 dark:bg-slate-900">
              <button
                className="w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer dark:text-slate-200 dark:hover:bg-slate-800"
                onClick={() => {
                  onSelectTab?.("Profile Details");
                  setAvatarMenu(false);
                }}
                type="button"
              >
                View profile
              </button>
              <Link
                className="w-full rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800"
                href="/"
                onClick={() => setAvatarMenu(false)}
              >
                Sign out
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

export { ProfileNav };
