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
        <section className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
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
              href="/super-admin/sports"
              className="text-xs font-semibold text-primary-700 hover:underline dark:text-primary-400"
            >
              View All Sports
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase font-semibold">
                  <th className="py-2.5 px-3">Sport</th>
                  <th className="py-2.5 px-3">Admin Assigned</th>
                  <th className="py-2.5 px-3">Registrations</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {[
                  ["Football", "Kasun Perera", "248", "Active", "football"],
                  ["Basketball", "Shanika Silva", "186", "Active", "basketball"],
                  ["Badminton", "Kasun Perera", "142", "Active", "badminton"],
                  ["Athletics", "Dinesh Jayawardena", "109", "Active", "athletics"],
                  ["Swimming", "Not assigned", "94", "Inactive", "swimming"],
                  ["Cricket", "Ruwan Fernando", "172", "Active", "cricket"],
                ].map(([name, admin, count, status, icon]) => (
                  <tr key={name} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2">
                        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                          <Icon name={icon as IconName} size={15} />
                        </span>
                        <strong className="font-semibold text-slate-900 dark:text-slate-100">{name}</strong>
                      </div>
                    </td>
                    <td className={`py-3 px-3 ${admin === "Not assigned" ? "italic text-amber-600 dark:text-amber-400" : "text-slate-600 dark:text-slate-300"}`}>
                      {admin}
                    </td>
                    <td className="py-3 px-3 font-semibold text-slate-800 dark:text-slate-200">{count}</td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        status === "Active"
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}>
                        {status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Side Column: Activity & Quick Actions */}
        <div className="space-y-6">
          {/* Recent Activity */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 mb-1">
              Recent Admin Activity
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              Latest system-wide actions
            </p>
            <div className="flex flex-col gap-3 text-xs">
              {[
                ["KP", "Kasun Perera", "updated the Football team roster", "8 min ago"],
                ["SS", "Shanika Silva", "created Basketball event “Open Trials”", "32 min ago"],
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
              <Link href="/super-admin/sports" className="w-full">
                <Button variant="primary" className="w-full justify-center gap-2">
                  <Icon name="plus" size={16} />
                  <span>Add New Sport</span>
                </Button>
              </Link>
              <Link href="/super-admin/assignments" className="w-full">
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
