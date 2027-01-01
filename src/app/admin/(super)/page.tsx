"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Icon, { type IconName } from "@/components/icons/Icon";
import Button from "@/components/ui/Button";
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
    void loadDashboard();
  }, [loadDashboard]);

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

  const stats: Array<[string, string, IconName, string]> = [
    [
      loading ? "—" : totals.totalSports.toLocaleString(),
      "Total Sports",
      "trophy",
      loading ? "Loading..." : `${totals.activeSports} active`,
    ],
    [
      loading ? "—" : totals.activeRegistrations.toLocaleString(),
      "Active Registrations",
      "people",
      loading ? "Loading..." : `${totals.activeStudents} verified students`,
    ],
    [
      loading ? "—" : uniqueAdminCount.toLocaleString(),
      "Active Sport Admins",
      "shield",
      loading ? "Loading..." : `${unassignedCount} active unassigned`,
    ],
    [
      loading ? "—" : upcomingEventsCount.toLocaleString(),
      "Upcoming Events",
      "calendar",
      "Across campus",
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

      {/* Super Stats Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([value, label, icon, note]) => (
          <article
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            key={label}
          >
            <div className="flex items-center justify-between text-slate-400">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                <Icon name={icon} size={20} />
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {note}
              </span>
            </div>
            <div className="mt-4">
              <strong className="block text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                {value}
              </strong>
              <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
            </div>
          </article>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Sports Overview Table */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 lg:col-span-2 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Sports Overview
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Registration and assignment status across the university
              </p>
            </div>
            <Link
              href="/admin/sports"
              className="text-xs font-semibold text-primary-700 hover:underline dark:text-primary-400"
            >
              View All Sports
            </Link>
          </div>

          {loading ? (
            <div className="space-y-3 py-4">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : sports.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No sports have been created yet.{" "}
              <Link href="/admin/sports" className="font-semibold text-primary-700 hover:underline">
                Add the first sport
              </Link>
              .
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800">
                    <th className="px-3 py-3">Sport</th>
                    <th className="px-3 py-3">Administrator</th>
                    <th className="px-3 py-3">Registrations</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3 text-right">Action</th>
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
                        <td className="px-3 py-3 font-semibold text-slate-900 dark:text-white">
                          {sport.name}
                        </td>
                        <td className="px-3 py-3 text-slate-600 dark:text-slate-300">
                          {assigned.length > 0 ? (
                            assigned.join(", ")
                          ) : (
                            <span className="text-amber-600 dark:text-amber-400">Unassigned</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-slate-600 dark:text-slate-300">{count}</td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              statusLabel === "Active"
                                ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                                : statusLabel === "Needs Admin"
                                ? "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                                : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                            }`}
                          >
                            {statusLabel}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <Link
                            href={`/admin/${sport.slug}`}
                            className="text-xs font-semibold text-primary-700 hover:underline dark:text-primary-400"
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
          )}
        </section>

        {/* Right column: Recent Activity & Quick Actions */}
        <div className="flex flex-col gap-6">
          {/* Recent Activity */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-1 text-base font-bold text-slate-900 dark:text-slate-100">
              Recent System Activity
            </h2>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Latest admin operations log
            </p>
            {loading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-9 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
                ))}
              </div>
            ) : activity.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                No system activity logged yet.
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                {activity.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-start gap-2.5 border-b border-slate-100 pb-2 last:border-0 dark:border-slate-800"
                  >
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-100 text-[10px] font-bold text-primary-800 dark:bg-primary-950 dark:text-primary-300">
                      {getInitials(entry.actorName || "SA")}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-slate-700 dark:text-slate-300">
                        <strong className="font-semibold text-slate-900 dark:text-white">
                          {entry.actorName || "Admin"}
                        </strong>{" "}
                        {formatActivityAction(entry)}
                      </p>
                      <time className="text-[10px] text-slate-400">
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
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="mb-1 text-base font-bold text-slate-900 dark:text-slate-100">
              Quick Actions
            </h2>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Common administrative tasks
            </p>
            <div className="flex flex-col gap-2.5">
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
