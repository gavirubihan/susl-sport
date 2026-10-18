"use client";

import { useState } from "react";
import Button from "../ui/Button";
import Drawer from "../ui/Drawer";
import EmptyState from "../ui/EmptyState";
import Icon from "../icons/Icon";
import type { SportRegistrationRecord } from "../../types/registration";

export type RegistrationsManagementProps = {
  sport: string;
};

export default function RegistrationsManagement({ sport }: RegistrationsManagementProps) {
  const [registrations, setRegistrations] = useState<SportRegistrationRecord[]>([
    { id: 1, indexNumber: "22CIS0275", name: "Kasun Perera", email: "22cis0275@ms.sab.ac.lk", mobile: "+94 77 123 4567", registeredDate: "2025-05-12", status: "Active" },
    { id: 2, indexNumber: "23CIS0142", name: "Nethmi Silva", email: "23cis0142@ms.sab.ac.lk", mobile: "+94 71 450 8821", registeredDate: "2025-05-16", status: "Active" },
    { id: 3, indexNumber: "22MGT0089", name: "Ravindu Jayasena", email: "22mgt0089@ms.sab.ac.lk", mobile: "+94 76 882 1034", registeredDate: "2025-05-15", status: "Active" },
    { id: 4, indexNumber: "24COM0211", name: "Sajini Fernando", email: "24com0211@ms.sab.ac.lk", mobile: "+94 75 610 2298", registeredDate: "2025-05-14", status: "Cancelled" },
    { id: 5, indexNumber: "22CIS0194", name: "Dulaj Perera", email: "22cis0194@ms.sab.ac.lk", mobile: "+94 70 348 7652", registeredDate: "2025-05-10", status: "Active" },
    { id: 6, indexNumber: "23FAS0067", name: "Anuki Bandara", email: "23fas0067@ms.sab.ac.lk", mobile: "+94 77 920 1143", registeredDate: "2025-05-08", status: "Cancelled" },
  ]);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedRegistration, setSelectedRegistration] = useState<SportRegistrationRecord | null>(null);

  const filteredRegistrations = registrations.filter((registration) => {
    const normalizedQuery = query.trim().toLowerCase();
    const matchesSearch =
      !normalizedQuery ||
      registration.name.toLowerCase().includes(normalizedQuery) ||
      registration.indexNumber.toLowerCase().includes(normalizedQuery);
    const matchesStatus = statusFilter === "All" || registration.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const updateStatus = (id: number, status: SportRegistrationRecord["status"]) => {
    setRegistrations((current) =>
      current.map((registration) =>
        registration.id === id ? { ...registration, status } : registration,
      ),
    );
    setSelectedRegistration((current) =>
      current?.id === id ? { ...current, status } : current,
    );
  };

  const downloadMemberList = () => {
    const headings = ["Index Number", "Name", "Email", "Mobile", "Registered Date", "Status"];
    const rows = filteredRegistrations.map((registration) => [
      registration.indexNumber,
      registration.name,
      registration.email,
      registration.mobile,
      registration.registeredDate,
      registration.status,
    ]);
    const csv = [headings, ...rows]
      .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${sport.toLowerCase()}-registrations.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
            {sport} administration
          </span>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Sport Registrations
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Review and manage verified student registrations for your assigned sport.
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={downloadMemberList} className="gap-2 self-start sm:self-end">
          <Icon name="download" size={17} />
          <span>Download Member List</span>
        </Button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative flex flex-1 items-center max-w-md">
          <span className="pointer-events-none absolute left-3.5 text-slate-400">
            <Icon name="search" size={17} />
          </span>
          <span className="sr-only">Search registrations</span>
          <input
            type="search"
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-4 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            placeholder="Search by index number or name"
            onChange={(event) => setQuery(event.target.value)}
            value={query}
          />
        </label>

        <label className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>Status</span>
          <select
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            onChange={(event) => setStatusFilter(event.target.value)}
            value={statusFilter}
          >
            <option value="All">All statuses</option>
            <option>Active</option>
            <option>Cancelled</option>
          </select>
        </label>
      </div>

      {/* Registrations Table Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-850">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-6 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
          <span>
            <strong className="text-slate-900 dark:text-slate-100">
              {filteredRegistrations.length}
            </strong>{" "}
            registrations
          </span>
          {(query || statusFilter !== "All") && (
            <button
              className="font-semibold text-primary-700 hover:underline cursor-pointer dark:text-primary-400"
              onClick={() => {
                setQuery("");
                setStatusFilter("All");
              }}
              type="button"
            >
              Clear filters
            </button>
          )}
        </div>

        {filteredRegistrations.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[640px]">
              <thead className="border-b border-slate-100 bg-slate-50/30 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/20">
                <tr>
                  <th className="px-6 py-3.5">Index Number</th>
                  <th className="px-6 py-3.5">Name</th>
                  <th className="px-6 py-3.5">Email</th>
                  <th className="px-6 py-3.5">Mobile</th>
                  <th className="px-6 py-3.5">Registered Date</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                {filteredRegistrations.map((registration) => (
                  <tr
                    key={registration.id}
                    onClick={() => setSelectedRegistration(registration)}
                    className="hover:bg-slate-50/70 cursor-pointer transition-colors dark:hover:bg-slate-800/40"
                  >
                    <td className="px-6 py-3.5 font-bold text-slate-900 dark:text-slate-100">
                      {registration.indexNumber}
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <span className="grid h-7 w-7 place-items-center rounded-full bg-primary-50 text-[10px] font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                          {registration.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
                        </span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {registration.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400">
                      {registration.email}
                    </td>
                    <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400">
                      {registration.mobile}
                    </td>
                    <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400">
                      {new Date(`${registration.registeredDate}T00:00:00`).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-6 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <select
                        aria-label={`Change status for ${registration.name}`}
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold border focus:outline-none ${
                          registration.status === "Active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800"
                            : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800"
                        }`}
                        onChange={(event) =>
                          updateStatus(
                            registration.id,
                            event.target.value as SportRegistrationRecord["status"],
                          )
                        }
                        value={registration.status}
                      >
                        <option>Active</option>
                        <option>Cancelled</option>
                      </select>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <button
                        aria-label={`View details for ${registration.name}`}
                        className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        onClick={(event) => {
                          event.stopPropagation();
                          setSelectedRegistration(registration);
                        }}
                        type="button"
                      >
                        <Icon name="chevron" size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            icon="search"
            title="No registrations found"
            description="Try a different search term or status filter."
            action={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setQuery("");
                  setStatusFilter("All");
                }}
              >
                Clear filters
              </Button>
            }
          />
        )}
      </section>

      <p className="flex items-center gap-2 text-[11px] text-slate-400">
        <Icon name="shield" size={14} />
        <span>This data is private and only visible to assigned administrators</span>
      </p>

      {/* Private Student Drawer */}
      <Drawer
        isOpen={Boolean(selectedRegistration)}
        onClose={() => setSelectedRegistration(null)}
        ariaLabelledBy="registration-detail-title"
      >
        {selectedRegistration && (
          <>
            <header className="flex items-center justify-between border-b border-slate-100 p-6 dark:border-slate-800">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                  Private student record
                </span>
                <h2 id="registration-detail-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  Registration Details
                </h2>
              </div>
              <button
                aria-label="Close registration details"
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
                onClick={() => setSelectedRegistration(null)}
                type="button"
              >
                <Icon name="x" size={19} />
              </button>
            </header>

            <div className="flex flex-col gap-6 p-6">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 place-items-center rounded-full bg-primary-100 text-sm font-bold text-primary-800 dark:bg-primary-950 dark:text-primary-300">
                  {selectedRegistration.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {selectedRegistration.name}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedRegistration.indexNumber}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/40">
                <div>
                  <span className="block text-[10px] text-slate-400">University email</span>
                  <a
                    href={`mailto:${selectedRegistration.email}`}
                    className="flex items-center gap-1.5 font-semibold text-primary-700 hover:underline dark:text-primary-400"
                  >
                    <Icon name="mail" size={15} /> {selectedRegistration.email}
                  </a>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">Mobile number</span>
                  <a
                    href={`tel:${selectedRegistration.mobile.replaceAll(" ", "")}`}
                    className="flex items-center gap-1.5 font-semibold text-primary-700 hover:underline dark:text-primary-400"
                  >
                    <Icon name="phone" size={15} /> {selectedRegistration.mobile}
                  </a>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">Registered sport</span>
                  <strong className="font-bold text-slate-800 dark:text-slate-200">{sport}</strong>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400">Registered date</span>
                  <strong className="font-bold text-slate-800 dark:text-slate-200">
                    {new Date(`${selectedRegistration.registeredDate}T00:00:00`).toLocaleDateString(
                      "en-GB",
                      { day: "2-digit", month: "long", year: "numeric" },
                    )}
                  </strong>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="changeStatusSelect"
                  className="text-[11px] font-semibold text-slate-600 dark:text-slate-400"
                >
                  Registration status
                </label>
                <select
                  id="changeStatusSelect"
                  className="h-11 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  onChange={(event) =>
                    updateStatus(
                      selectedRegistration.id,
                      event.target.value as SportRegistrationRecord["status"],
                    )
                  }
                  value={selectedRegistration.status}
                >
                  <option>Active</option>
                  <option>Cancelled</option>
                </select>
                <p className="text-[11px] text-slate-400">
                  Changing this status updates the student's registration immediately.
                </p>
              </div>

              <div className="mt-4 flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-[11px] text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                <Icon name="shield" size={16} className="shrink-0" />
                <p>Handle student contact information according to university privacy policy.</p>
              </div>
            </div>
          </>
        )}
      </Drawer>
    </div>
  );
}

export { RegistrationsManagement };
