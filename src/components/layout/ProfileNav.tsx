"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Brand from "./Brand";
import Icon from "../icons/Icon";
import StudentAvatar from "../ui/StudentAvatar";
import { Skeleton } from "../ui/Skeleton";
import { useTheme } from "../ThemeProvider";
import { useAuth } from "@/hooks/useAuth";
import { logout } from "@/lib/services/auth";

export type ProfileNavProps = {
  activeTab?: string;
  onSelectTab?: (tab: string) => void;
  userName?: string;
  photoURL?: string | null;
  isSportAdmin?: boolean;
  sportIds?: string[];
  loadingUser?: boolean;
  onLogout?: () => void | Promise<void>;
};

export default function ProfileNav({
  activeTab = "Registered Sports",
  onSelectTab,
  userName = "Student",
  photoURL,
  isSportAdmin: propIsSportAdmin,
  sportIds: propSportIds,
  loadingUser = false,
  onLogout,
}: ProfileNavProps) {
  const router = useRouter();
  const { dark, toggleDark } = useTheme();
  const authState = useAuth();
  const [avatarMenu, setAvatarMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const isSportAdmin = propIsSportAdmin ?? authState.isSportAdmin;
  const sportIds = propSportIds ?? authState.sportIds;
  const hasManagedSports = isSportAdmin && sportIds.length > 0;

  useEffect(() => {
    if (!avatarMenu) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setAvatarMenu(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setAvatarMenu(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [avatarMenu]);

  const handleOpenManageSport = () => {
    setAvatarMenu(false);
    if (onSelectTab) {
      onSelectTab("Manage Sport");
      return;
    }
    router.push("/profile?tab=manage");
  };

  const handleSignOut = async () => {
    setAvatarMenu(false);
    if (onLogout) {
      await onLogout();
      return;
    }
    await logout();
    router.push("/login");
  };

  return (
    <header className="sticky top-0 z-[30] h-[68px] border-b border-slate-200/80 bg-white/90 backdrop-blur-md transition-colors dark:border-slate-800/80 dark:bg-slate-900/90">
      <div className="page-container flex h-full items-center justify-between gap-3">
        <Brand />

        <div className="flex items-center gap-1.5 sm:gap-2.5">
          {!loadingUser && hasManagedSports && (
            <button
              type="button"
              onClick={handleOpenManageSport}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-primary-700 px-3 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-primary-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:bg-primary-600 dark:hover:bg-primary-700"
            >
              <Icon name="shield" size={14} />
              <span className="sm:hidden">Manage</span>
              <span className="hidden sm:inline">Manage Sport</span>
            </button>
          )}

          <Link
            href="/sports"
            className="hidden h-9 items-center gap-1.5 rounded-xl border border-slate-200/80 bg-white px-3 text-xs font-semibold text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 sm:inline-flex dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <span>Browse Sports</span>
            <Icon name="external-link" size={14} className="text-slate-400" />
          </Link>

          <span
            aria-hidden="true"
            className="hidden h-5 w-px bg-slate-200 sm:block dark:bg-slate-800"
          />

          <button
            type="button"
            onClick={toggleDark}
            aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
            title={dark ? "Switch to light mode" : "Switch to dark mode"}
            className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 pointer-coarse:size-11 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <Icon name={dark ? "sun" : "moon"} size={18} />
          </button>

          {loadingUser ? (
            <div
              aria-busy="true"
              aria-label="Loading account"
              className="flex h-10 items-center gap-2 px-1.5 sm:pl-2 sm:pr-2.5"
            >
              <Skeleton className="size-8 rounded-full" />
              <div className="hidden space-y-1.5 sm:block">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-2.5 w-16" />
              </div>
            </div>
          ) : (
          <div className="relative" data-active-tab={activeTab} ref={menuRef}>
            <button
              aria-expanded={avatarMenu}
              aria-haspopup="menu"
              className={`flex h-10 cursor-pointer items-center gap-2 rounded-xl border px-1.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 sm:pl-2 sm:pr-2.5 ${
                avatarMenu
                  ? "border-primary-300 bg-primary-50/40 dark:border-primary-800 dark:bg-primary-950/30"
                  : "border-transparent hover:border-slate-200 hover:bg-slate-50 dark:hover:border-slate-800 dark:hover:bg-slate-800/70"
              }`}
              onClick={() => setAvatarMenu((open) => !open)}
              type="button"
            >
              <StudentAvatar name={userName} photoURL={photoURL} size="small" />
              <div className="hidden text-left sm:block">
                <strong className="block max-w-[140px] truncate text-xs font-semibold leading-tight text-slate-900 dark:text-white">
                  {userName}
                </strong>
                <span
                  className={`block text-xs leading-tight ${
                    hasManagedSports
                      ? "font-semibold text-primary-700 dark:text-primary-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {hasManagedSports ? "Sport Administrator" : "Student Portal"}
                </span>
              </div>
              <Icon
                name="chevron"
                size={14}
                className={`hidden text-slate-400 transition-transform duration-150 sm:block ${
                  avatarMenu ? "-rotate-90" : "rotate-90"
                }`}
              />
            </button>

            {avatarMenu && (
              <div
                role="menu"
                aria-label="Account menu"
                className="absolute right-0 top-[calc(100%+8px)] z-[1100] w-64 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl ring-1 ring-slate-950/5 dark:border-slate-800 dark:bg-slate-900 dark:ring-white/5"
              >
                <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="flex items-center gap-2.5">
                    <StudentAvatar name={userName} photoURL={photoURL} size="small" />
                    <div className="min-w-0">
                      <strong className="block truncate text-xs font-bold text-slate-900 dark:text-white">
                        {userName}
                      </strong>
                      <span
                        className={`text-xs ${
                          hasManagedSports
                            ? "font-semibold text-primary-700 dark:text-primary-400"
                            : "text-slate-500 dark:text-slate-400"
                        }`}
                      >
                        {hasManagedSports ? "Sport Administrator" : "Student Account"}
                      </span>
                    </div>
                  </div>
                </div>

                {hasManagedSports && (
                  <div className="border-b border-slate-100 p-1.5 dark:border-slate-800">
                    <span className="block px-3 pb-1 pt-1 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      Sport Administration
                    </span>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handleOpenManageSport}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-50 dark:text-primary-300 dark:hover:bg-primary-950/50"
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon name="shield" size={15} />
                        <span>Manage Sport</span>
                      </span>
                      {sportIds.length > 1 && (
                        <span className="rounded-full bg-primary-100 px-1.5 py-0.5 text-xs font-bold leading-none text-primary-800 dark:bg-primary-950 dark:text-primary-300">
                          {sportIds.length}
                        </span>
                      )}
                    </button>
                  </div>
                )}

                <div className="p-1.5">
                  <button
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    onClick={() => {
                      onSelectTab?.("Profile Details");
                      setAvatarMenu(false);
                    }}
                    role="menuitem"
                    type="button"
                  >
                    <Icon name="people" size={15} className="text-slate-400" />
                    <span>Profile Details</span>
                  </button>
                  <Link
                    href="/sports"
                    role="menuitem"
                    onClick={() => setAvatarMenu(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Icon name="trophy" size={15} className="text-slate-400" />
                    <span>Browse Sports</span>
                  </Link>
                </div>

                <div className="border-t border-slate-100 p-1.5 dark:border-slate-800">
                  <button
                    className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    onClick={() => void handleSignOut()}
                    role="menuitem"
                    type="button"
                  >
                    <Icon name="logout" size={15} />
                    <span>Sign Out</span>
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

export { ProfileNav };
