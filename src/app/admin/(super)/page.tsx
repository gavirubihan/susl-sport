"use client";

import Link from "next/link";
import Icon, { type IconName } from "@/components/icons/Icon";
import Button from "@/components/ui/Button";

export default function SuperAdminDashboardPage() {
  return (
    <div className="space-y-8 pb-16">
      {/* Super Stats Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["16", "Total Sports", "trophy", "+2 this year"],
          ["1,842", "Students Registered", "people", "+12.4% this term"],
          ["12", "Active Sport Admins", "shield", "4 sports unassigned"],
          ["24", "Upcoming Events", "calendar", "Next 30 days"],
        ].map(([value, label, icon, note]) => (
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
                {value}
              </strong>
              <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
            </div>
          </article>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Sports Overview Table */}
        <section className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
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

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[540px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-3">Sport</th>
                  <th className="py-3 px-3">Administrator</th>
                  <th className="py-3 px-3">Registrations</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {[
                  { name: "Football", slug: "football", admin: "Kasun Perera", count: "248", status: "Active" },
                  { name: "Cricket", slug: "cricket", admin: "Ruwan Fernando", count: "312", status: "Active" },
                  { name: "Badminton", slug: "badminton", admin: "Unassigned", count: "189", status: "Needs Admin" },
                  { name: "Basketball", slug: "basketball", admin: "Nuwan Wickrama", count: "142", status: "Active" },
                  { name: "Swimming", slug: "swimming", admin: "Dilani Alwis", count: "196", status: "Active" },
                  { name: "Athletics", slug: "athletics", admin: "Dinesh Jayawardena", count: "284", status: "Active" },
                ].map((row) => (
                  <tr key={row.name} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                      {row.name}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {row.admin}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {row.count}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          row.status === "Active"
                            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300"
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <Link
                        href={`/admin/${row.slug}`}
                        className="text-xs font-semibold text-primary-700 hover:underline dark:text-primary-400"
                      >
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Right column: Recent Activity & Quick Actions */}
        <div className="flex flex-col gap-6">
          {/* Recent Activity */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
              Recent System Activity
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Latest admin operations log
            </p>
            <div className="space-y-3 text-xs">
              {[
                ["KP", "Kasun Perera", "approved 8 Football registrations", "10 min ago"],
                ["DJ", "Dinesh Jayawardena", "exported Athletics registrations", "1 hr ago"],
                ["RF", "Ruwan Fernando", "changed Cricket timetable", "3 hrs ago"],
                ["AW", "You", "assigned Badminton administrator", "Yesterday"],
              ].map(([initials, name, action, time]) => (
                <div key={`${name}-${time}`} className="flex items-start gap-2.5 pb-2 border-b border-slate-100 dark:border-slate-800 last:border-0">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-100 text-primary-800 dark:bg-primary-950 dark:text-primary-300 font-bold text-[10px]">
                    {initials}
                  </span>
                  <div className="flex-1">
                    <p className="text-slate-700 dark:text-slate-300">
                      <strong className="font-semibold text-slate-900 dark:text-white">{name}</strong> {action}
                    </p>
                    <time className="text-[10px] text-slate-400">{time}</time>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Quick Actions */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
              Quick Actions
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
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
