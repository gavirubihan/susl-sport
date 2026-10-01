"use client";

import { usePathname, useParams, useRouter } from "next/navigation";
import AdminSidebar, { type AdminNavItem } from "@/components/layout/AdminSidebar";
import StudentAvatar from "@/components/ui/StudentAvatar";

export default function SportAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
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

  const switcherSlot = (
    <label className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-800/60">
      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
        Managing sport
      </span>
      <select
        aria-label="Managing sport"
        className="bg-transparent text-xs font-bold text-slate-900 outline-none cursor-pointer dark:text-slate-100"
        value={displayName}
        onChange={(event) => {
          const target = event.target.value.toLowerCase();
          router.push(`/admin/${target}`);
        }}
      >
        <option value="Football">Football</option>
        <option value="Badminton">Badminton</option>
        <option value="Basketball">Basketball</option>
        <option value="Cricket">Cricket</option>
      </select>
    </label>
  );

  return (
    <div className="flex min-h-screen bg-slate-50/50 transition-colors dark:bg-slate-950">
      <AdminSidebar
        activeSection={getActiveSection()}
        headerSlot={switcherSlot}
        navItems={adminNav}
        navAriaLabel="Sport administration"
        footerLink={{ href: "/admin", label: "Super Admin Portal", icon: "shield" }}
      />

      <main className="flex-1 overflow-y-auto p-6 lg:p-10">
        {/* Topbar */}
        <header className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-center dark:border-slate-800">
          <div>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Sports Administration
            </span>
            <div className="flex items-center gap-3">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-slate-100">
                {displayName}
              </h1>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                Active Sport
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 self-end sm:self-auto">
            <div className="text-right">
              <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                Kasun Perera
              </strong>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">
                Sport Administrator
              </span>
            </div>
            <StudentAvatar size="small" />
          </div>
        </header>

        {children}
      </main>
    </div>
  );
}
