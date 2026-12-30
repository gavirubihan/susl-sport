"use client";

import { useState } from "react";
import { usePathname, useParams, useRouter } from "next/navigation";
import AdminSidebar, { type AdminNavItem } from "@/components/layout/AdminSidebar";
import Dropdown from "@/components/ui/Dropdown";
import StudentAvatar from "@/components/ui/StudentAvatar";
import Icon from "@/components/icons/Icon";

export default function SportAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const params = useParams();
  const router = useRouter();
  const rawSport = (params?.sport as string) || "football";
  const sport = rawSport.toLowerCase();
  const displayName = rawSport.charAt(0).toUpperCase() + rawSport.slice(1);

  const adminNav: AdminNavItem[] = [
    { label: "Dashboard", icon: "shield", href: `/admin/${sport}` },
    { label: "Sport Details", icon: "trophy", href: `/admin/${sport}/details` },
    { label: "Team/Roster", icon: "people", href: `/admin/${sport}/roster` },
    { label: "Timetable", icon: "calendar", href: `/admin/${sport}/timetable` },
    { label: "Events", icon: "location", href: `/admin/${sport}/events` },
    { label: "Registrations", icon: "check", href: `/admin/${sport}/registrations` },
  ];

  const getActiveSection = () => {
    if (!pathname) return "Dashboard";
    if (pathname.includes("/details")) return "Sport Details";
    if (pathname.includes("/roster")) return "Team/Roster";
    if (pathname.includes("/timetable")) return "Timetable";
    if (pathname.includes("/events")) return "Events";
    if (pathname.includes("/registrations")) return "Registrations";
    return "Dashboard";
  };

  const managingSports = ["Football", "Badminton", "Basketball", "Cricket"];
  if (!managingSports.includes(displayName)) managingSports.unshift(displayName);

  const switcherSlot = (
    <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/60">
      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
        Managing sport
      </span>
      <Dropdown
        ariaLabel="Managing sport"
        fullWidth
        onChange={(value) => {
          router.push(`/admin/${value.toLowerCase()}`);
        }}
        options={managingSports.map((sportName) => ({
          value: sportName,
          label: sportName,
        }))}
        size="xs"
        value={displayName}
        variant="ghost"
      />
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50/50 transition-colors dark:bg-slate-950">
      <AdminSidebar
        activeSection={getActiveSection()}
        headerSlot={switcherSlot}
        navItems={adminNav}
        navAriaLabel="Sport administration"
        footerLink={{ href: "/admin", label: "Super Admin Portal", icon: "shield" }}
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
                  Sports Administration
                </span>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
                    {displayName}
                  </h1>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                    Active Sport
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:block text-right">
                <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                  Kasun Perera
                </strong>
                <span className="text-[10px] text-slate-500 dark:text-slate-400">
                  Sport Administrator
                </span>
              </div>
              <StudentAvatar size="small" />
            </div>
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}

