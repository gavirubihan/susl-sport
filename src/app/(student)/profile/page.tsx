"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import ProfileNav from "@/components/layout/ProfileNav";
import StudentAvatar from "@/components/ui/StudentAvatar";
import FloatingField from "@/components/ui/FloatingField";
import Button from "@/components/ui/Button";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";
import Icon, { type IconName } from "@/components/icons/Icon";

export default function ProfilePage() {
  const router = useRouter();
  const isSportAdmin = true;
  const [activeTab, setActiveTab] = useState("Profile Details");
  const [saved, setSaved] = useState(false);
  const [registeredSports, setRegisteredSports] = useState([
    { name: "Football", icon: "football" as IconName, date: "12 May 2025", status: "Active" },
    { name: "Badminton", icon: "badminton" as IconName, date: "03 April 2025", status: "Active" },
  ]);
  const tabs = ["Profile Details", "Registered Sports", ...(isSportAdmin ? ["Manage Sport"] : [])];

  const cancelRegistration = (name: string) => {
    setRegisteredSports((current) =>
      current.map((sport) => (sport.name === name ? { ...sport, status: "Cancelled" } : sport)),
    );
  };

  return (
    <div className="min-h-screen bg-slate-50/60 pb-20 transition-colors dark:bg-slate-900">
      <ProfileNav activeTab={activeTab} onSelectTab={setActiveTab} />

      <main className="mx-auto w-[min(1200px,calc(100%-48px))] max-[720px]:w-[min(100%-32px,1200px)]">
        {/* Profile Header Identity */}
        <section className="my-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-850">
          <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-center">
            <div className="flex flex-col items-center gap-2">
              <StudentAvatar size="large" />
              <button
                type="button"
                className="text-[11px] font-semibold text-primary-700 hover:underline cursor-pointer dark:text-primary-400"
              >
                Change photo
              </button>
            </div>
            <div className="text-center sm:text-left">
              <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
                <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-slate-100">
                  Kasun Perera
                </h1>
                {isSportAdmin && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700 dark:border-primary-900 dark:bg-primary-950 dark:text-primary-300">
                    <Icon name="shield" size={13} />
                    <span>Sport Admin</span>
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                22CIS0275 · Faculty of Computing
              </p>
            </div>
          </div>
        </section>

        {/* Profile Navigation Tabs */}
        <div
          className="flex border-b border-slate-200 dark:border-slate-800 overflow-x-auto gap-2"
          role="tablist"
          aria-label="Profile sections"
        >
          {tabs.map((tab) => (
            <button
              className={`border-b-2 px-5 py-3 text-xs font-bold whitespace-nowrap transition-all cursor-pointer ${
                activeTab === tab
                  ? "border-primary-700 text-primary-700 dark:border-primary-400 dark:text-primary-400"
                  : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
              key={tab}
              onClick={() => setActiveTab(tab)}
              type="button"
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Tab Panels */}
        <section className="py-8" role="tabpanel">
          {/* TAB 1: PROFILE DETAILS */}
          {activeTab === "Profile Details" && (
            <div className="flex flex-col gap-8">
              {saved && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-300">
                  Changes saved successfully.
                </div>
              )}

              {/* Card 1: University Identity */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-850">
                <div className="mb-6 flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      University Identity
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Verified from university student records.
                    </p>
                  </div>
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400">
                    <Icon name="shield" size={14} />
                    <span>Read-only</span>
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FloatingField
                    defaultValue="Kasun Perera"
                    disabled
                    id="profileFullName"
                    label="Full Name"
                    type="text"
                  />
                  <FloatingField
                    defaultValue="22CIS0275"
                    disabled
                    id="profileIndexNumber"
                    label="Index Number"
                    type="text"
                  />
                  <FloatingField
                    defaultValue="2002-05-18"
                    disabled
                    id="profileDob"
                    label="Date of Birth"
                    type="text"
                  />
                  <FloatingField
                    defaultValue="Male"
                    disabled
                    id="profileGender"
                    label="Gender"
                    type="text"
                  />
                  <FloatingField
                    className="sm:col-span-2"
                    defaultValue="22cis0275@ms.sab.ac.lk"
                    disabled
                    id="profileUniversityEmail"
                    label="University Email"
                    type="email"
                  />
                </div>
              </div>

              {/* Card 2: Contact Information */}
              <form
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-850"
                onSubmit={(event) => {
                  event.preventDefault();
                  setSaved(true);
                  window.setTimeout(() => setSaved(false), 2500);
                }}
              >
                <div className="mb-6 flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Contact Information
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Keep your backup contact details up to date.
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-400">Editable</span>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FloatingField
                    defaultValue="kasun.p@gmail.com"
                    id="profileOtherEmail"
                    label="Personal Email (Optional)"
                    type="email"
                  />
                  <FloatingField
                    defaultValue="771234567"
                    id="profilePhone"
                    label="Mobile Number"
                    prefix="+94"
                    type="tel"
                  />
                </div>

                <div className="mt-8 flex justify-end">
                  <Button variant="primary" type="submit">
                    Save Changes
                  </Button>
                </div>
              </form>

              {/* Card 3: Security */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-850">
                <div className="mb-6 flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Security &amp; Password
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Manage your password and active sessions.
                    </p>
                  </div>
                </div>

                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <strong className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                      Change account password
                    </strong>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      We recommend updating your password once per semester.
                    </p>
                  </div>
                  <Button variant="ghost">Change Password</Button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: REGISTERED SPORTS */}
          {activeTab === "Registered Sports" && (
            <div className="flex flex-col gap-8">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-850">
                <div className="mb-6 flex items-start justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
                  <div>
                    <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                      Active Registrations
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Sports you have registered for this academic year.
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    <strong className="font-semibold text-slate-700 dark:text-slate-200">
                      {registeredSports.filter((sport) => sport.status === "Active").length}
                    </strong>{" "}
                    active
                  </span>
                </div>

                {registeredSports.length > 0 ? (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {registeredSports.map((sport) => (
                      <div
                        className="flex flex-col justify-between rounded-xl border border-slate-200 p-5 shadow-xs transition-all dark:border-slate-700 dark:bg-slate-800/40"
                        key={sport.name}
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                              <Icon name={sport.icon} size={26} />
                            </span>
                            <div>
                              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                                {sport.name}
                              </h3>
                              <p className="text-xs text-slate-400">Registered {sport.date}</p>
                            </div>
                          </div>
                          <StatusPill tone={sport.status === "Active" ? "success" : "danger"}>
                            {sport.status}
                          </StatusPill>
                        </div>

                        <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-700/60">
                          <Link
                            className="text-xs font-semibold text-primary-700 hover:underline dark:text-primary-400"
                            href={`/sports/${sport.name.toLowerCase()}`}
                          >
                            View sport page
                          </Link>
                          {sport.status === "Active" && (
                            <button
                              className="text-xs text-slate-400 hover:text-red-600 hover:underline cursor-pointer dark:hover:text-red-400"
                              onClick={() => cancelRegistration(sport.name)}
                              type="button"
                            >
                              Cancel registration
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    icon="trophy"
                    title="You haven't registered for any sport yet"
                    description="Explore campus sports and find the right team or activity for you."
                    action={
                      <Link href="/sports">
                        <Button variant="primary" size="sm">
                          Browse Sports
                        </Button>
                      </Link>
                    }
                  />
                )}
              </div>

              {/* Explore More Sports */}
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 dark:border-slate-800 dark:bg-slate-850">
                <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      Explore More Sports
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Discover another way to get active on campus.
                    </p>
                  </div>
                  <Link href="/sports">
                    <Button variant="ghost" size="sm" className="gap-2">
                      <span>View all sports</span>
                      <Icon name="arrow" size={14} />
                    </Button>
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {[
                    ["Basketball", "basketball", "186 members"],
                    ["Swimming", "swimming", "94 members"],
                    ["Athletics", "athletics", "109 members"],
                  ].map(([name, icon, members]) => (
                    <article
                      className="flex items-center justify-between rounded-xl border border-slate-200 p-4 transition-all hover:border-primary-300 dark:border-slate-700"
                      key={name}
                    >
                      <div className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                          <Icon name={icon as IconName} size={22} />
                        </span>
                        <div>
                          <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100">{name}</h3>
                          <p className="text-[11px] text-slate-400">{members}</p>
                        </div>
                      </div>
                      <Link href={`/sports/${name.toLowerCase()}`}>
                        <Button variant="ghost" size="sm">
                          View
                        </Button>
                      </Link>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MANAGE SPORT */}
          {activeTab === "Manage Sport" && isSportAdmin && (
            <div className="flex flex-col gap-6">
              <div className="mb-2">
                <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                  Administration
                </span>
                <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
                  Sports You Administer
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  You have been assigned administrator privileges for the following university sports:
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                {[
                  {
                    name: "Football",
                    icon: "football" as IconName,
                    role: "Head Administrator",
                    members: "248 registered",
                    schedule: "4 sessions / week",
                    event: "Open Trials (May 24)",
                  },
                  {
                    name: "Badminton",
                    icon: "badminton" as IconName,
                    role: "Assistant Administrator",
                    members: "142 registered",
                    schedule: "3 sessions / week",
                    event: "Inter-Faculty Cup (June 02)",
                  },
                ].map((sport) => (
                  <article
                    className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs transition-all hover:border-primary-300 dark:border-slate-800 dark:bg-slate-850"
                    key={sport.name}
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3.5">
                          <span className="grid h-12 w-12 place-items-center rounded-xl bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                            <Icon name={sport.icon} size={28} />
                          </span>
                          <div>
                            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                              {sport.name}
                            </h3>
                            <span className="text-xs text-slate-400">{sport.role}</span>
                          </div>
                        </div>
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                          Active Admin
                        </span>
                      </div>

                      <div className="my-6 grid grid-cols-3 gap-3 border-y border-slate-100 py-4 text-center dark:border-slate-800">
                        <div>
                          <strong className="block text-base font-extrabold text-slate-900 dark:text-slate-100">
                            {sport.members.split(" ")[0]}
                          </strong>
                          <span className="text-[10px] text-slate-400">Students</span>
                        </div>
                        <div>
                          <strong className="block text-base font-extrabold text-slate-900 dark:text-slate-100">
                            {sport.schedule.split(" ")[0]}
                          </strong>
                          <span className="text-[10px] text-slate-400">Weekly slots</span>
                        </div>
                        <div>
                          <strong className="block text-base font-extrabold text-slate-900 dark:text-slate-100">
                            {sport.event}
                          </strong>
                          <span className="text-[10px] text-slate-400">Next event</span>
                        </div>
                      </div>
                    </div>

                    <Button
                      variant="primary"
                      onClick={() => router.push(`/admin/${sport.name.toLowerCase()}`)}
                      className="w-full justify-center"
                    >
                      <span>Open Dashboard</span>
                      <Icon name="arrow" size={16} />
                    </Button>
                  </article>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export { ProfilePage };
