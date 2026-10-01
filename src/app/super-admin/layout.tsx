"use client";

import { usePathname } from "next/navigation";
import AdminSidebar, { type AdminNavItem } from "@/components/layout/AdminSidebar";

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  const superAdminNav: AdminNavItem[] = [
    { label: "Dashboard", icon: "shield", href: "/super-admin" },
    { label: "All Sports", icon: "trophy", href: "/super-admin/sports" },
    { label: "Admin Assignments", icon: "people", href: "/super-admin/assignments" },
    { label: "All Registrations", icon: "check", href: "/super-admin/registrations" },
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
      />

      <main className="flex-1 overflow-y-auto p-6 lg:p-10">
        {/* Topbar */}
        <header className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center dark:border-slate-800">
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              University Sports Center
            </span>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
              {activeSection}
            </h1>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <div className="text-right">
              <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                Dr. Anura Wijesinghe
              </strong>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                Super Administrator
              </span>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-700 font-bold text-white text-xs">
              AW
            </span>
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
