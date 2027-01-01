"use client";

import { use, useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Icon, { type IconName } from "@/components/icons/Icon";
import StatusPill from "@/components/ui/StatusPill";
import Button from "@/components/ui/Button";
import { getManagedSport, getSportCounts, type SportCounts } from "@/lib/services/sportsAdmin";
import { listPracticeSessions } from "@/lib/services/timetable";
import { listSportRegistrations } from "@/lib/services/registrations";
import { listSportEvents } from "@/lib/services/events";
import { formatIsoDate } from "@/lib/utils/sportIcon";
import type { PracticeSessionRecord, SportEventRecord } from "@/lib/contracts/events";
import type { RegistrationRecord } from "@/lib/contracts/registrations";

type PageProps = {
  params: Promise<{ sport: string }>;
};

export default function SportAdminDashboardPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const sportId = decodeURIComponent(resolvedParams.sport).toLowerCase();

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [sportName, setSportName] = useState(
    sportId
      .split("-")
      .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
      .join(" ")
  );
  const [counts, setCounts] = useState<SportCounts>({
    registrationsCount: 0,
    teamMembersCount: 0,
  });
  const [sessions, setSessions] = useState<PracticeSessionRecord[]>([]);
  const [recentRegs, setRecentRegs] = useState<RegistrationRecord[]>([]);
  const [events, setEvents] = useState<SportEventRecord[]>([]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [sportDoc, countsData, sessionsData, regsPage, eventsData] = await Promise.all([
        getManagedSport(sportId).catch(() => null),
        getSportCounts(sportId),
        listPracticeSessions(sportId),
        listSportRegistrations(sportId, { pageSize: 5 }),
        listSportEvents(sportId),
      ]);
      if (sportDoc) setSportName(sportDoc.name);
      setCounts(countsData);
      setSessions(sessionsData);
      setRecentRegs(regsPage.items);
      setEvents(eventsData);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load sport dashboard.");
    } finally {
      setLoading(false);
    }
  }, [sportId]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const nowMs = Date.now();
  const nextEvent =
    [...events]
      .filter((ev) => ev.status === "Scheduled" && ev.date && Date.parse(ev.date) >= nowMs)
      .sort((a, b) => Date.parse(a.date!) - Date.parse(b.date!))[0] ?? null;

  const uniqueDays = Array.from(new Set(sessions.map((s) => s.day.slice(0, 3)))).join(" / ");

  const stats: Array<[string, string, IconName, string]> = [
    [
      loading ? "—" : counts.registrationsCount.toLocaleString(),
      "Registered Students",
      "people",
      "Active registrations",
    ],
    [
      loading ? "—" : counts.teamMembersCount.toLocaleString(),
      "Team Roster",
      "shield",
      "Active squad members",
    ],
    [
      loading ? "—" : sessions.length.toLocaleString(),
      "Weekly Sessions",
      "calendar",
      loading ? "Loading..." : uniqueDays || "No days scheduled",
    ],
    [
      loading ? "—" : nextEvent ? nextEvent.title : "None",
      "Next Event",
      "location",
      loading ? "Loading..." : nextEvent ? formatIsoDate(nextEvent.date) : "No upcoming events",
    ],
  ];

  return (
    <div className="flex flex-col gap-6 pb-16">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {sportName} Overview
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Monitor registrations, active squad, practice schedule, and upcoming events.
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

      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map(([val, label, icon, note]) => (
          <article
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            key={label}
          >
            <div className="flex items-center justify-between gap-2 text-slate-400">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                <Icon name={icon} size={20} />
              </span>
              <span className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {note}
              </span>
            </div>
            <div className="mt-4">
              <strong className="block truncate text-2xl font-extrabold text-slate-900 dark:text-slate-100">
                {val}
              </strong>
              <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
            </div>
          </article>
        ))}
      </div>

      {/* Quick Overview Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Practice Sessions Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Practice Timetable
            </h2>
            <Link
              href={`/admin/${sportId}/timetable`}
              className="text-xs font-semibold text-primary-700 hover:underline dark:text-primary-400"
            >
              View all
            </Link>
          </div>
          {loading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : sessions.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No weekly practice sessions configured yet.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {sessions.slice(0, 4).map((session) => (
                <div key={session.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <strong className="block text-slate-800 dark:text-slate-200">
                      {session.day}
                    </strong>
                    <span className="block truncate text-slate-500 dark:text-slate-400">
                      {session.startTime} – {session.endTime} · {session.location}
                    </span>
                  </div>
                  <StatusPill tone="success" size="sm">
                    {session.sessionType}
                  </StatusPill>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Registrations Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Recent Registrations
            </h2>
            <Link
              href={`/admin/${sportId}/registrations`}
              className="text-xs font-semibold text-primary-700 hover:underline dark:text-primary-400"
            >
              View all
            </Link>
          </div>
          {loading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
              ))}
            </div>
          ) : recentRegs.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No students have registered for this sport yet.
            </p>
          ) : (
            <div className="flex flex-col divide-y divide-slate-100 text-xs dark:divide-slate-800">
              {recentRegs.map((reg) => (
                <div key={reg.regId} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <strong className="block truncate text-slate-800 dark:text-slate-200">
                      {reg.fullName}
                    </strong>
                    <span className="text-slate-500 dark:text-slate-400">
                      {reg.indexNo} · {formatIsoDate(reg.registeredAt)}
                    </span>
                  </div>
                  <StatusPill
                    tone={
                      reg.status === "active"
                        ? "success"
                        : reg.status === "waitlisted"
                        ? "warning"
                        : "danger"
                    }
                    size="sm"
                  >
                    {reg.status === "active"
                      ? "Active"
                      : reg.status === "waitlisted"
                      ? "Waitlisted"
                      : "Cancelled"}
                  </StatusPill>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Quick Navigation Cards */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 text-base font-bold text-slate-900 dark:text-slate-100">
          Management Modules
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[
            {
              title: "Sport Details",
              href: `/admin/${sportId}/details`,
              desc: "Public overview & cover",
              icon: "trophy",
            },
            {
              title: "Team Roster",
              href: `/admin/${sportId}/roster`,
              desc: "Official squad & history",
              icon: "people",
            },
            {
              title: "Timetable",
              href: `/admin/${sportId}/timetable`,
              desc: "Practice slots & venue",
              icon: "calendar",
            },
            {
              title: "Events",
              href: `/admin/${sportId}/events`,
              desc: "Matches, flyers & notices",
              icon: "location",
            },
            {
              title: "Registrations",
              href: `/admin/${sportId}/registrations`,
              desc: "Student applications",
              icon: "check",
            },
          ].map((m) => (
            <Link
              key={m.title}
              href={m.href}
              className="group flex flex-col rounded-xl border border-slate-200 p-4 transition-all hover:border-primary-400 hover:shadow-xs dark:border-slate-700/60 dark:hover:border-primary-600"
            >
              <span className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg bg-primary-50 text-primary-700 transition-transform group-hover:scale-105 dark:bg-primary-950/60 dark:text-primary-300">
                <Icon name={m.icon as IconName} size={18} />
              </span>
              <strong className="text-sm font-bold text-slate-900 group-hover:text-primary-700 dark:text-white dark:group-hover:text-primary-400">
                {m.title}
              </strong>
              <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{m.desc}</span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
