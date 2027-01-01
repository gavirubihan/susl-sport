"use client";

import { useState, useEffect } from "react";
import { usePathname, useParams, useRouter } from "next/navigation";
import Link from "next/link";
import AdminSidebar, { type AdminNavItem } from "@/components/layout/AdminSidebar";
import AdminHeader, { type AdminBreadcrumbItem } from "@/components/layout/AdminHeader";
import Dropdown from "@/components/ui/Dropdown";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { useAuth } from "@/hooks/useAuth";
import {
  getManagedSport,
  listAllSportsAdmin,
  listSportsByIds,
} from "@/lib/services/sportsAdmin";
import { getMyProfile } from "@/lib/services/studentProfile";
import type { ManagedSport } from "@/lib/contracts/sports";

function formatSlugTitle(slug: string): string {
  return slug
    .split("-")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");
}

export default function SportAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const params = useParams();
  const router = useRouter();
  const { user, loading, isAuthenticated, isSuperAdmin, sportIds, logout } = useAuth();

  const rawSport = typeof params?.sport === "string" ? params.sport : "";
  const sport = decodeURIComponent(rawSport).toLowerCase();

  const [availableSports, setAvailableSports] = useState<ManagedSport[]>([]);
  const [currentSport, setCurrentSport] = useState<ManagedSport | null>(null);
  const [studentName, setStudentName] = useState<string | null>(null);
  const [studentPhoto, setStudentPhoto] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace(`/login?next=${encodeURIComponent(`/admin/${sport}`)}`);
    }
  }, [loading, isAuthenticated, router, sport]);

  const hasAccess = isSuperAdmin || sportIds.includes(sport);

  useEffect(() => {
    if (loading || !isAuthenticated || !hasAccess) return;
    let mounted = true;

    if (isSuperAdmin) {
      listAllSportsAdmin()
        .then((sports) => {
          if (!mounted) return;
          setAvailableSports(sports);
          const match = sports.find((s) => s.slug === sport) ?? null;
          setCurrentSport(match);
          if (!match && sport) {
            return getManagedSport(sport).then((fetched) => {
              if (mounted) setCurrentSport(fetched);
            });
          }
        })
        .catch((err) => {
          console.warn("Failed to load sports for admin switcher:", err);
        });
    } else {
      listSportsByIds(sportIds)
        .then((sports) => {
          if (!mounted) return;
          setAvailableSports(sports);
          setCurrentSport(sports.find((s) => s.slug === sport) ?? null);
        })
        .catch((err) => {
          console.warn("Failed to load assigned sports:", err);
        });

      getMyProfile()
        .then((profile) => {
          if (!mounted) return;
          setStudentName(profile.fullName);
          setStudentPhoto(profile.photoURL);
        })
        .catch(() => {
          // Best-effort profile display
        });
    }

    return () => {
      mounted = false;
    };
  }, [loading, isAuthenticated, hasAccess, isSuperAdmin, sport, sportIds.join(",")]);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50/50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3 text-xs font-medium text-slate-500 dark:text-slate-400">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-primary-700 dark:border-slate-700 dark:border-t-primary-400" />
          <span>Loading sport workspace...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (!hasAccess) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50/50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-md">
          <EmptyState
            icon="shield"
            title="Access denied"
            description="You are not assigned to administer this sport. Contact the University Sports Center if you need access."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/profile">
                  <Button variant="primary" size="sm">
                    Go to My Profile
                  </Button>
                </Link>
                <Link href="/sports">
                  <Button variant="ghost" size="sm">
                    Browse Sports
                  </Button>
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const displayName = currentSport?.name || formatSlugTitle(sport);
  const isActiveSport = currentSport ? currentSport.status === "active" : true;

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

  const activeSection = getActiveSection();

  const switcherOptions = availableSports.length
    ? availableSports.some((s) => s.slug === sport)
      ? availableSports.map((s) => ({ value: s.slug, label: s.name }))
      : [
          { value: sport, label: displayName },
          ...availableSports.map((s) => ({ value: s.slug, label: s.name })),
        ]
    : [{ value: sport, label: displayName }];

  const switcherSlot = (
    <div className="flex flex-col gap-1.5 rounded-xl border border-slate-200/80 bg-slate-50/80 p-2.5 dark:border-slate-800 dark:bg-slate-800/50">
      <span
        className={`text-[9px] font-bold uppercase tracking-wider ${
          isSuperAdmin ? "text-primary-700 dark:text-primary-400" : "text-slate-400"
        }`}
      >
        {isSuperAdmin ? "Super Admin · Managing Sport" : "Managing Sport"}
      </span>
      <Dropdown
        ariaLabel="Managing sport"
        fullWidth
        onChange={(value) => {
          router.push(`/admin/${value}`);
        }}
        options={switcherOptions}
        size="xs"
        value={sport}
        variant="ghost"
      />
    </div>
  );

  const actorDisplayName = isSuperAdmin
    ? user?.displayName || "Super Admin"
    : studentName || user?.displayName || user?.indexNo || "Sport Admin";

  const breadcrumbs: AdminBreadcrumbItem[] = isSuperAdmin
    ? [
        { label: "Super Admin", href: "/admin" },
        { label: displayName, href: `/admin/${sport}` },
        ...(activeSection !== "Dashboard" ? [{ label: activeSection }] : []),
      ]
    : [
        { label: "Sports Admin" },
        { label: displayName, href: `/admin/${sport}` },
        ...(activeSection !== "Dashboard" ? [{ label: activeSection }] : []),
      ];

  const menuLinks = isSuperAdmin
    ? [
        { label: "Back to Super Admin", href: "/admin", icon: "shield" as const },
        { label: "Manage All Sports", href: "/admin/sports", icon: "trophy" as const },
        { label: `View Public ${displayName}`, href: `/sports/${sport}`, icon: "external-link" as const },
      ]
    : [
        { label: "Manage Sport", href: "/profile?tab=manage", icon: "shield" as const },
        { label: "My Student Profile", href: "/profile", icon: "people" as const },
        { label: `View Public ${displayName}`, href: `/sports/${sport}`, icon: "external-link" as const },
      ];

  return (
    <div className="flex min-h-screen bg-slate-50/60 transition-colors dark:bg-slate-950">
      <AdminSidebar
        activeSection={activeSection}
        headerSlot={switcherSlot}
        navItems={adminNav}
        navAriaLabel="Sport administration"
        footerLink={
          isSuperAdmin
            ? { href: "/admin", label: "Back to Super Admin", icon: "shield" }
            : { href: "/profile", label: "My Student Profile", icon: "arrow" }
        }
        mobileOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader
          breadcrumbs={breadcrumbs}
          isSuperAdmin={isSuperAdmin}
          menuLinks={menuLinks}
          onLogout={handleLogout}
          onOpenMobileMenu={() => setSidebarOpen(true)}
          photoURL={isSuperAdmin ? null : studentPhoto}
          quickAction={{ label: "Public Page", href: `/sports/${sport}` }}
          roleLabel={isSuperAdmin ? "Super Administrator" : "Sport Administrator"}
          statusBadge={{
            label: isActiveSport ? "Active" : "Inactive",
            tone: isActiveSport ? "success" : "neutral",
          }}
          userName={actorDisplayName}
          userSubtitle={isSuperAdmin ? "University Sports Center" : user?.indexNo ?? undefined}
        />

        <main className="min-w-0 flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1400px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
