"use client";

import { use, useState, useEffect } from "react";
import Link from "next/link";
import Icon, { type IconName } from "@/components/icons/Icon";
import StatusPill from "@/components/ui/StatusPill";

type PageProps = {
  params: Promise<{ sport: string }>;
};

export default function SportAdminDashboardPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const sport = resolvedParams.sport;
  const displayName = sport.charAt(0).toUpperCase() + sport.slice(1);
  const [teamCount, setTeamCount] = useState("22");

  useEffect(() => {
    const key = `team_capacity_${sport.toLowerCase()}`;
    const saved = localStorage.getItem(key);
    if (saved) {
      setTeamCount(saved);
    }
  }, [sport]);

  return (
    <div className="flex flex-col gap-8 pb-16">
      {/* Stat Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["248", "Registered Students", "people", "+12 this term", "success"],
          [teamCount, "Team Roster", "shield", "Squad complete", "neutral"],
          ["4", "Weekly Sessions", "calendar", "Mon / Wed / Fri", "info"],
          ["Open Trials", "Next Event", "location", "In 5 days", "warning"],
        ].map(([val, label, icon, note]) => (
          <article
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            key={label}
          >
            <div className="flex items-center justify-between text-slate-400">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                <Icon name={icon as IconName} size={20} />
              </span>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{note}</span>
            </div>
            <div className="mt-4">
              <strong className="block text-2xl font-extrabold text-slate-900 dark:text-slate-100">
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
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Practice Timetable
            </h2>
            <Link
              href={`/admin/${sport}/timetable`}
              className="text-xs font-semibold text-primary-700 hover:underline dark:text-primary-400"
            >
              View all
            </Link>
          </div>
          <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {[
              ["Monday", "04:30 PM - 06:30 PM", "Main Ground", "Active"],
              ["Wednesday", "04:30 PM - 06:30 PM", "Main Ground", "Active"],
              ["Friday", "04:00 PM - 06:00 PM", "Fitness Center", "Active"],
              ["Saturday", "07:30 AM - 09:30 AM", "Main Ground", "Active"],
            ].map(([day, time, venue, stat]) => (
              <div key={day} className="flex items-center justify-between py-2.5">
                <div>
                  <strong className="block text-slate-800 dark:text-slate-200">{day}</strong>
                  <span className="text-slate-500 dark:text-slate-400">{time} · {venue}</span>
                </div>
                <StatusPill tone="success">{stat}</StatusPill>
              </div>
            ))}
          </div>
        </section>

        {/* Recent Registrations Card */}
        <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Recent Registrations
            </h2>
            <Link
              href={`/admin/${sport}/registrations`}
              className="text-xs font-semibold text-primary-700 hover:underline dark:text-primary-400"
            >
              View all
            </Link>
          </div>
          <div className="flex flex-col divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {[
              ["Kasun Perera", "22CIS0275", "18 May 2025", "Active"],
              ["Dulaj Perera", "22CIS0194", "15 May 2025", "Active"],
              ["Sahan Fernando", "23MGT0042", "12 May 2025", "Active"],
              ["Kavinda Silva", "21FAS0188", "10 May 2025", "Cancelled"],
            ].map(([name, idx, date, stat]) => (
              <div key={idx} className="flex items-center justify-between py-2.5">
                <div>
                  <strong className="block text-slate-800 dark:text-slate-200">{name}</strong>
                  <span className="text-slate-500 dark:text-slate-400">{idx} · {date}</span>
                </div>
                <StatusPill tone={stat === "Active" ? "success" : "danger"}>{stat}</StatusPill>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Quick Navigation Cards */}
      <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-4">
          Management Modules
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {[
            { title: "Sport Details", href: `/admin/${sport}/details`, desc: "Public overview & rules", icon: "trophy" },
            { title: "Team Roster", href: `/admin/${sport}/roster`, desc: "Official squad & positions", icon: "people" },
            { title: "Timetable", href: `/admin/${sport}/timetable`, desc: "Practice slots & ground", icon: "calendar" },
            { title: "Events", href: `/admin/${sport}/events`, desc: "Matches & trials", icon: "location" },
            { title: "Registrations", href: `/admin/${sport}/registrations`, desc: "Student applications", icon: "check" },
          ].map((m) => (
            <Link
              key={m.title}
              href={m.href}
              className="flex flex-col p-4 rounded-xl border border-slate-200 dark:border-slate-700/60 hover:border-primary-400 dark:hover:border-primary-600 hover:shadow-xs transition-all group"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary-50 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300 mb-3 group-hover:scale-105 transition-transform">
                <Icon name={m.icon as IconName} size={18} />
              </span>
              <strong className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-primary-700 dark:group-hover:text-primary-400">
                {m.title}
              </strong>
              <span className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {m.desc}
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
