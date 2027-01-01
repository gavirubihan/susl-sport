"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import AdminSidebar, { type AdminNavItem } from "@/components/layout/AdminSidebar";
import AdminHeader from "@/components/layout/AdminHeader";
import Icon from "@/components/icons/Icon";
import SkipLink from "@/components/ui/SkipLink";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { AdminAuthReadyProvider } from "@/components/layout/AdminAuthContext";
import { useAuth } from "@/hooks/useAuth";

export default function SuperAdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, isAuthenticated, isSuperAdmin, logout } = useAuth();

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace("/login?next=/admin");
    }
  }, [loading, isAuthenticated, router]);

  const handleLogout = async () => {
    await logout();
    router.push("/login");
  };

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
    <div className="flex min-h-[56px] items-center gap-2.5 rounded-xl border border-slate-200/90 bg-slate-50/70 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-800/50">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg border border-primary-100/70 bg-primary-50/80 text-primary-700 dark:border-primary-900/50 dark:bg-primary-950/50 dark:text-primary-300">
        <Icon name="shield" size={20} />
      </span>
      <div className="min-w-0 flex-1">
        <strong className="block truncate text-sm font-bold leading-tight text-slate-900 dark:text-white">
          Sports Center
        </strong>
        <span className="mt-0.5 block truncate text-xs font-medium leading-tight text-primary-700 dark:text-primary-400">
          Super Admin
        </span>
      </div>
    </div>
  );

  if (!loading && !isAuthenticated) {
    return null;
  }

  if (!loading && !isSuperAdmin) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-slate-50/50 p-6 dark:bg-slate-950">
        <div className="w-full max-w-md">
          <EmptyState
            icon="shield"
            title="Administrator access required"
            description="This workspace is restricted to University Sports Center Super Administrators."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/profile">
                  <Button variant="primary" size="sm">
                    Go to My Profile
                  </Button>
                </Link>
                <Link href="/">
                  <Button variant="ghost" size="sm">
                    Public Portal
                  </Button>
                </Link>
              </div>
            }
          />
        </div>
      </div>
    );
  }

  const adminReady = !loading && isAuthenticated && isSuperAdmin;
  const displayName = user?.displayName || "Super Admin";

  return (
    <div className="flex min-h-dvh bg-slate-50/60 transition-colors dark:bg-slate-950">
      <SkipLink />
      <AdminSidebar
        activeSection={activeSection}
        headerSlot={headerSlot}
        navItems={superAdminNav}
        navAriaLabel="Super administration"
        footerLink={{ href: "/", label: "Public portal", icon: "external-link" }}
        mobileOpen={sidebarOpen}
        onCloseMobile={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader
          breadcrumbs={[
            { label: "Sports Center", href: "/admin" },
            { label: activeSection },
          ]}
          isSuperAdmin
          loadingUser={loading}
          menuLinks={[
            { label: "Super Admin Dashboard", href: "/admin", icon: "shield" },
            { label: "Manage All Sports", href: "/admin/sports", icon: "trophy" },
            { label: "Public Sports Portal", href: "/", icon: "external-link" },
          ]}
          onLogout={handleLogout}
          onOpenMobileMenu={() => setSidebarOpen(true)}
          quickAction={{ label: "Public Portal", href: "/" }}
          roleLabel="Super Administrator"
          userName={displayName}
          userSubtitle="University Sports Center"
        />

        <main id="main" tabIndex={-1} className="min-w-0 flex-1 overflow-x-clip p-4 focus:outline-none sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1400px]">
            <AdminAuthReadyProvider ready={adminReady}>
              {children}
            </AdminAuthReadyProvider>
          </div>
        </main>
      </div>
    </div>
  );
}
