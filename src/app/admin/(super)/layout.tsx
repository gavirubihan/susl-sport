"use client";

import { useState, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import AdminSidebar, { type AdminNavItem } from "@/components/layout/AdminSidebar";
import AdminHeader from "@/components/layout/AdminHeader";
import Button from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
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

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50/50 dark:bg-slate-950">
        <div className="flex flex-col items-center gap-3 text-xs font-medium text-slate-500 dark:text-slate-400">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-primary-700 dark:border-slate-700 dark:border-t-primary-400" />
          <span>Loading administration workspace...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (!isSuperAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50/50 p-6 dark:bg-slate-950">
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

  const displayName = user?.displayName || "Super Admin";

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
    <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3 dark:border-slate-800 dark:bg-slate-800/50">
      <span className="block text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
        Super Admin Workspace
      </span>
      <strong className="mt-0.5 block text-xs font-bold text-slate-900 dark:text-slate-100">
        University Sports Center
      </strong>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50/60 transition-colors dark:bg-slate-950">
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

        <main className="min-w-0 flex-1 overflow-x-hidden p-4 sm:p-6 lg:p-8">
          <div className="mx-auto w-full max-w-[1400px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
