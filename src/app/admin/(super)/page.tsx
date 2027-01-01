"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Icon, { type IconName } from "@/components/icons/Icon";
import SportLogo from "@/components/icons/SportLogo";
import Button from "@/components/ui/Button";
import DashboardStatCard from "@/components/ui/DashboardStatCard";
import { useAdminReady } from "@/components/layout/AdminAuthContext";
import StatusPill from "@/components/ui/StatusPill";
import {
  ActivityFeedSkeleton,
  ResponsiveTableSkeleton,
} from "@/components/ui/Skeleton";
import {
  getSportCounts,
  getSystemTotals,
  listAllSportsAdmin,
  type SportCounts,
  type SystemTotals,
} from "@/lib/services/sportsAdmin";
import { listAssignments } from "@/lib/services/assignments";
import { listRecentActivity } from "@/lib/services/activity";
import { formatIsoDate, getInitials } from "@/lib/utils/sportIcon";
import type { ManagedSport } from "@/lib/contracts/sports";
import type { ActivityLogRecord, AdminAssignmentRecord } from "@/lib/contracts/assignments";

function formatActivityAction(entry: ActivityLogRecord): string {
  const sportLabel = entry.sportId ? ` (${entry.sportId})` : "";
  switch (entry.action) {
    case "admin.assign":
      return `assigned sport admin${sportLabel}`;
    case "admin.revoke":
      return `revoked sport admin${sportLabel}`;
    case "sport.delete":
      return `deleted sport${sportLabel}`;
    case "sport.create":
      return `created sport${sportLabel}`;
    default:
      return `${entry.action}${sportLabel}`;
  }
}

export default function SuperAdminDashboardPage() {
  const adminReady = useAdminReady();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [totals, setTotals] = useState<SystemTotals>({
    totalSports: 0,
    activeSports: 0,
    activeRegistrations: 0,
    activeStudents: 0,
    activeAssignments: 0,
  });
  const [sports, setSports] = useState<ManagedSport[]>([]);
  const [sportCounts, setSportCounts] = useState<Record<string, SportCounts>>({});
  const [assignments, setAssignments] = useState<AdminAssignmentRecord[]>([]);
  const [activity, setActivity] = useState<ActivityLogRecord[]>([]);
  const [upcomingEventsCount, setUpcomingEventsCount] = useState(0);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [totalsData, sportsData, assignmentsData, activityData, eventsRes] =
        await Promise.all([
          getSystemTotals(),
          listAllSportsAdmin(),
          listAssignments({ status: "active" }),
          listRecentActivity(8).catch(() => [] as ActivityLogRecord[]),
          fetch("/api/events?scope=upcoming&limit=50")
            .then((r) => r.json().catch(() => null))
            .catch(() => null),
        ]);

      setTotals(totalsData);
      setSports(sportsData);
      setAssignments(assignmentsData);
      setActivity(activityData);
      if (eventsRes?.ok && Array.isArray(eventsRes.data)) {
        setUpcomingEventsCount(eventsRes.data.length);
      }

      const countEntries = await Promise.all(
        sportsData.map(async (s) => {
          try {
            const c = await getSportCounts(s.slug);
            return [s.slug, c] as const;
          } catch {
            return [s.slug, { registrationsCount: 0, teamMembersCount: 0 }] as const;
          }
        })
      );
      setSportCounts(Object.fromEntries(countEntries));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!adminReady) return;
    void loadDashboard();
  }, [adminReady, loadDashboard]);

  const adminsBySport = new Map<string, string[]>();
  for (const a of assignments) {
    const existing = adminsBySport.get(a.sportId) ?? [];
    existing.push(a.adminName || a.indexNo);
    adminsBySport.set(a.sportId, existing);
  }

  const unassignedCount = sports.filter(
    (s) => s.status === "active" && !adminsBySport.has(s.slug)
  ).length;

  const uniqueAdminCount = new Set(assignments.map((a) => a.indexNo)).size;

  const stats: Array<[string, string, IconName, string, boolean]> = [
    [
      totals.totalSports.toLocaleString(),
      "Total Sports",
      "trophy",
      `${totals.activeSports} active`,
      true,
    ],
    [
      totals.activeRegistrations.toLocaleString(),
      "Active Registrations",
      "people",
      `${totals.activeStudents} verified students`,
      true,
    ],
    [
      uniqueAdminCount.toLocaleString(),
      "Active Sport Admins",
      "shield",
      `${unassignedCount} active unassigned`,
      true,
    ],
    [
      upcomingEventsCount.toLocaleString(),
      "Upcoming Events",
      "calendar",
      "Across the university",
      false,
    ],
  ];

  return (
    <div className="space-y-6 pb-16">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Overview of university sports, registrations, and administrator activity.
        </p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          <span>{errorMsg}</span>
          <Button variant="ghost" size="sm" onClick={() => void loadDashboard()}>
            Retry
          </Button>
        </div>
      )}

      {/* Super Stats Grid — real icons & labels, shimmer only dynamic values */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map(([value, label, icon, note, noteIsDynamic]) => (
          <DashboardStatCard
            key={label}
            value={value}
            label={label}
            icon={icon}
            note={note}
            loading={loading}
            noteLoading={loading && noteIsDynamic}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Sports Overview Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:items-center sm:px-6 sm:py-5 dark:border-slate-800">
            <div className="min-w-0">
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Sports Overview
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Registration and assignment status across the university
              </p>
            </div>
            <Link
              href="/admin/sports"
              className="inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-lg px-2 py-1 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:text-primary-400 dark:hover:bg-primary-950/50"
            >
              <span className="sm:hidden">View all</span>
              <span className="hidden sm:inline">View All Sports</span>
              <Icon name="chevron" size={14} />
            </Link>
          </div>

          {loading ? (
            <ResponsiveTableSkeleton
              rows={5}
              variant="compact"
              headers={[
                "Sport",
                "Administrator",
                "Registrations",
                "Status",
                { label: "Action", align: "right" },
              ]}
            />
          ) : sports.length === 0 ? (
            <div className="px-4 py-10 text-center text-xs text-slate-500 sm:px-6 dark:text-slate-400">
              No sports have been created yet.{" "}
              <Link href="/admin/sports" className="font-semibold text-primary-700 hover:underline">
                Add the first sport
              </Link>
              .
            </div>
          ) : (
            <>
              {/* Mobile compact list */}
              <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
                {sports.slice(0, 8).map((sport) => {
                  const assigned = adminsBySport.get(sport.slug) ?? [];
                  const count = sportCounts[sport.slug]?.registrationsCount ?? 0;
                  const needsAdmin = sport.status === "active" && assigned.length === 0;
                  const statusLabel =
                    sport.status === "inactive"
                      ? "Inactive"
                      : needsAdmin
                      ? "Needs Admin"
                      : "Active";

                  return (
                    <li key={sport.slug}>
                      <Link
                        href={`/admin/${sport.slug}`}
                        aria-label={`Manage ${sport.name}`}
                        className="group flex items-center gap-3 px-4 py-3 transition-colors hover:bg-slate-50 active:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-700/40 dark:hover:bg-slate-800/50 dark:active:bg-slate-800"
                      >
                        <SportLogo
                          slug={sport.slug}
                          name={sport.name}
                          logoUrl={sport.logoUrl}
                          variant="tile"
                          size="sm"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <strong className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                              {sport.name}
                            </strong>
                            <StatusPill
                              tone={
                                statusLabel === "Active"
                                  ? "success"
                                  : statusLabel === "Needs Admin"
                                  ? "warning"
                                  : "neutral"
                              }
                              size="sm"
                              className="shrink-0 whitespace-nowrap"
                            >
                              {statusLabel}
                            </StatusPill>
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                            <span className="min-w-0 truncate">
                              {assigned.length === 0 ? (
                                <span className="font-medium text-amber-700 dark:text-amber-400">
                                  Unassigned
                                </span>
                              ) : assigned.length === 1 ? (
                                <span className="text-slate-500 dark:text-slate-400">
                                  {assigned[0]}
                                </span>
                              ) : (
                                <span className="text-slate-500 dark:text-slate-400">
                                  {assigned[0]}{" "}
                                  <span className="font-medium text-slate-600 dark:text-slate-300">
                                    +{assigned.length - 1}
                                  </span>
                                </span>
                              )}
                            </span>
                            <span className="shrink-0 font-medium tabular-nums text-slate-500 dark:text-slate-400">
                              {count} {count === 1 ? "reg" : "regs"}
                            </span>
                          </div>
                        </div>
                        <Icon
                          name="chevron"
                          size={16}
                          className="shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 dark:text-slate-500"
                        />
                      </Link>
                    </li>
                  );
                })}
              </ul>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-400">
                      <th className="py-3 pl-6 pr-3">Sport</th>
                      <th className="px-3 py-3">Administrator</th>
                      <th className="px-3 py-3">Registrations</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="py-3 pl-3 pr-6 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {sports.slice(0, 8).map((sport) => {
                      const assigned = adminsBySport.get(sport.slug) ?? [];
                      const count = sportCounts[sport.slug]?.registrationsCount ?? 0;
                      const needsAdmin = sport.status === "active" && assigned.length === 0;
                      const statusLabel =
                        sport.status === "inactive"
                          ? "Inactive"
                          : needsAdmin
                          ? "Needs Admin"
                          : "Active";

                      return (
                        <tr key={sport.slug} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <td className="py-3 pl-6 pr-3 font-semibold text-slate-900 dark:text-white">
                            <div className="flex items-center gap-2.5">
                              <SportLogo
                                slug={sport.slug}
                                name={sport.name}
                                logoUrl={sport.logoUrl}
                                variant="tile"
                                size="sm"
                              />
                              <span className="truncate">{sport.name}</span>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                            {assigned.length > 0 ? (
                              <span
                                className="block max-w-[200px] truncate"
                                title={assigned.join(", ")}
                              >
                                {assigned.join(", ")}
                              </span>
                            ) : (
                              <span className="text-amber-700 dark:text-amber-400">Unassigned</span>
                            )}
                          </td>
                          <td className="px-3 py-3 tabular-nums text-slate-600 dark:text-slate-300">
                            {count}
                          </td>
                          <td className="px-3 py-3">
                            <StatusPill
                              tone={
                                statusLabel === "Active"
                                  ? "success"
                                  : statusLabel === "Needs Admin"
                                  ? "warning"
                                  : "neutral"
                              }
                              size="sm"
                            >
                              {statusLabel}
                            </StatusPill>
                          </td>
                          <td className="py-3 pl-3 pr-6 text-right">
                            <Link
                              href={`/admin/${sport.slug}`}
                              className="inline-flex items-center gap-0.5 whitespace-nowrap text-xs font-semibold text-primary-700 hover:underline dark:text-primary-400"
                            >
                              Manage
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {sports.length > 8 && (
                <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-2.5 text-center sm:px-6 dark:border-slate-800 dark:bg-slate-800/30">
                  <Link
                    href="/admin/sports"
                    className="inline-flex min-h-9 items-center justify-center gap-1 text-xs font-semibold text-primary-700 hover:underline dark:text-primary-400"
                  >
                    <span>View all {sports.length} sports</span>
                    <Icon name="chevron" size={14} />
                  </Link>
                </div>
              )}
            </>
          )}
        </section>

        {/* Right column: Recent Activity & Quick Actions */}
        <div className="flex flex-col gap-6">
          {/* Recent Activity */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-1 text-base font-bold text-slate-900 dark:text-slate-100">
              Recent Activity
            </h2>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Latest updates across the portal
            </p>
            {loading ? (
              <ActivityFeedSkeleton rows={4} />
            ) : activity.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                No recent activity yet.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                {activity.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start gap-2.5 border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-100 text-xs font-bold text-primary-800 dark:bg-primary-950 dark:text-primary-300">
                      {getInitials(entry.actorName || "SA")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-slate-700 dark:text-slate-300">
                        <strong className="font-semibold text-slate-900 dark:text-white">
                          {entry.actorName || "Admin"}
                        </strong>{" "}
                        {formatActivityAction(entry)}
                      </p>
                      <time className="text-xs text-slate-500 dark:text-slate-400">
                        {formatIsoDate(entry.timestamp, {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </time>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Quick Actions */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-1 text-base font-bold text-slate-900 dark:text-slate-100">
              Quick Actions
            </h2>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Common administrative tasks
            </p>
            <div className="grid grid-cols-1 gap-2.5 xs:grid-cols-2 lg:grid-cols-1">
              <Link href="/admin/sports" className="w-full">
                <Button variant="primary" className="w-full justify-center gap-2">
                  <Icon name="plus" size={16} />
                  <span>Add New Sport</span>
                </Button>
              </Link>
              <Link href="/admin/assignments" className="w-full">
                <Button variant="ghost" className="w-full justify-center gap-2">
                  <Icon name="people" size={16} />
                  <span>Assign Admin</span>
                </Button>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
