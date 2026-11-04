"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import AdminSidebar, { type AdminNavItem } from "@/components/layout/AdminSidebar";
import Icon from "@/components/icons/Icon";

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();

  const superAdminNav: AdminNavItem[] = [
    { label: "Dashboard", icon: "shield", href: "/admin" },
    { label: "All Sports", icon: "trophy", href: "/admin/sports" },
    { label: "Admin Assignments", icon: "people", href: "/admin/assignments" },
    { label: "All Registrations", icon: "check", href: "/admin/registrations" },
  ];

  const getActiveSection = () => {
    if (!pathname) return "Dashboard";
    if (pathname.includes("/sports")) return "All Sports";
    if (pathname.includes("/assignments")) return "Admin Assignments";
    if (pathname.includes("/registrations")) return "All Registrations";
    return "Dashboard";
  };

  const activeSection = getActiveSection();

  const headerSlot = (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/60">
      <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
        System workspace
      </span>
      <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
        University Sports Center
      </strong>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50/50 transition-colors dark:bg-slate-950">
      <AdminSidebar
        activeSection={activeSection}
        headerSlot={headerSlot}
        navItems={superAdminNav}
        navAriaLabel="Super administration"
        footerLink={{ href: "/", label: "Public portal", icon: "arrow" }}
        mobileOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
      />

      <main className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-6 lg:p-10">
        {/* Topbar */}
        <header className="mb-6 lg:mb-8 flex flex-col gap-4 border-b border-slate-200 pb-5 dark:border-slate-800">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                className="grid h-10 w-10 shrink-0 cursor-pointer place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 md:hidden"
                aria-label="Open navigation menu"
              >
                <Icon name="menu" size={20} />
              </button>
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  University Sports Center
                </span>
                <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
                  {activeSection}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:block text-right">
                <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                  Dr. Anura Wijesinghe
                </strong>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  Super Administrator
                </span>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-700 font-bold text-white text-xs shadow-xs">
                AW
              </span>
            </div>
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}

