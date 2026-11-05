"use client";

import { useState } from "react";
import Icon from "@/components/icons/Icon";
import Modal from "@/components/ui/Modal";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import type { SystemRegistration } from "@/types/registration";

export default function AllRegistrationsManagement() {
  const registrations: SystemRegistration[] = [
    { id: 1, indexNumber: "22CIS0275", name: "Kasun Perera", email: "22cis0275@ms.sab.ac.lk", mobile: "+94 77 123 4567", sport: "Football", registeredDate: "2025-05-18", status: "Active" },
    { id: 2, indexNumber: "23CIS0142", name: "Nethmi Silva", email: "23cis0142@ms.sab.ac.lk", mobile: "+94 71 450 8821", sport: "Basketball", registeredDate: "2025-05-18", status: "Active" },
    { id: 3, indexNumber: "22MGT0089", name: "Ravindu Jayasena", email: "22mgt0089@ms.sab.ac.lk", mobile: "+94 76 882 1034", sport: "Cricket", registeredDate: "2025-05-17", status: "Active" },
    { id: 4, indexNumber: "24COM0211", name: "Sajini Fernando", email: "24com0211@ms.sab.ac.lk", mobile: "+94 75 610 2298", sport: "Badminton", registeredDate: "2025-05-16", status: "Cancelled" },
    { id: 5, indexNumber: "22CIS0194", name: "Dulaj Perera", email: "22cis0194@ms.sab.ac.lk", mobile: "+94 70 348 7652", sport: "Football", registeredDate: "2025-05-15", status: "Active" },
    { id: 6, indexNumber: "23FAS0067", name: "Anuki Bandara", email: "23fas0067@ms.sab.ac.lk", mobile: "+94 77 920 1143", sport: "Athletics", registeredDate: "2025-05-14", status: "Active" },
    { id: 7, indexNumber: "23MGT0178", name: "Chamod Wickrama", email: "23mgt0178@ms.sab.ac.lk", mobile: "+94 72 330 9451", sport: "Swimming", registeredDate: "2025-05-12", status: "Cancelled" },
    { id: 8, indexNumber: "24CIS0048", name: "Imasha Gunawardena", email: "24cis0048@ms.sab.ac.lk", mobile: "+94 78 441 6207", sport: "Basketball", registeredDate: "2025-05-11", status: "Active" },
  ];
  const sports = ["All Sports", "Football", "Basketball", "Badminton", "Athletics", "Swimming", "Cricket"];
  const [query, setQuery] = useState("");
  const [sportFilter, setSportFilter] = useState("All Sports");
  const [statusFilter, setStatusFilter] = useState("All Statuses");
  const [selectedRegistration, setSelectedRegistration] = useState<SystemRegistration | null>(null);

  const filteredRegistrations = registrations.filter((registration) => {
    const normalizedQuery = query.trim().toLowerCase();
    return (
      (!normalizedQuery ||
        registration.name.toLowerCase().includes(normalizedQuery) ||
        registration.indexNumber.toLowerCase().includes(normalizedQuery)) &&
      (sportFilter === "All Sports" || registration.sport === sportFilter) &&
      (statusFilter === "All Statuses" || registration.status === statusFilter)
    );
  });

  const exportRegistrations = () => {
    const rows = filteredRegistrations.map((registration) => [
      registration.indexNumber,
      registration.name,
      registration.sport,
      registration.email,
      registration.mobile,
      registration.registeredDate,
      registration.status,
    ]);
    const csv = [
      ["Index Number", "Name", "Sport", "Email", "Mobile", "Registered Date", "Status"],
      ...rows,
    ]
      .map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "all-sport-registrations.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClearFilters = () => {
    setQuery("");
    setSportFilter("All Sports");
    setStatusFilter("All Statuses");
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-primary dark:text-primary-light">
            University Sports Center
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            All Registrations
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Review student registrations across every university sport.
          </p>
        </div>
        <Button
          variant="ghost"
          onClick={exportRegistrations}
          className="self-start sm:self-auto gap-2"
        >
          <Icon name="download" size={17} />
          <span>Export Registrations</span>
        </Button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary dark:bg-primary-900/30 dark:text-primary-light">
            <Icon name="people" size={20} />
          </span>
          <div>
            <strong className="block text-xl font-bold text-slate-900 dark:text-white">1,842</strong>
            <span className="text-xs text-slate-500 dark:text-slate-400">Total registrations</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
            <Icon name="calendar" size={20} />
          </span>
          <div>
            <strong className="block text-xl font-bold text-slate-900 dark:text-white">86</strong>
            <span className="text-xs text-slate-500 dark:text-slate-400">Registered this week</span>
          </div>
        </div>
        <div className="flex items-center text-xs text-slate-500 dark:text-slate-400 border-t md:border-t-0 md:border-l border-slate-100 dark:border-slate-800 pt-3 md:pt-0 md:pl-4">
          <p>
            Across <strong className="text-slate-700 dark:text-slate-300 font-semibold">16 active sports</strong> in the current academic year
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <label className="relative flex-1 flex items-center">
          <Icon name="search" size={17} className="absolute left-3.5 text-slate-400 pointer-events-none" />
          <input
            aria-label="Search registrations"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by index number or name..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors"
          />
        </label>
        <div className="flex gap-2">
          <select
            value={sportFilter}
            onChange={(e) => setSportFilter(e.target.value)}
            aria-label="Filter by sport"
            className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer transition-colors"
          >
            {sports.map((sport) => (
              <option key={sport} value={sport}>{sport}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by status"
            className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary cursor-pointer transition-colors"
          >
            <option>All Statuses</option>
            <option>Active</option>
            <option>Cancelled</option>
          </select>
        </div>
      </div>

      {/* Table Card */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            <strong className="font-semibold text-slate-700 dark:text-slate-200">{filteredRegistrations.length}</strong> records shown
          </span>
          {(query || sportFilter !== "All Sports" || statusFilter !== "All Statuses") && (
            <button
              onClick={handleClearFilters}
              type="button"
              className="text-xs text-primary font-medium hover:underline cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>

        {filteredRegistrations.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse min-w-[640px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider bg-slate-50/50 dark:bg-slate-900/50">
                  <th className="px-6 py-3.5">Index Number</th>
                  <th className="px-6 py-3.5">Name</th>
                  <th className="px-6 py-3.5">Sport</th>
                  <th className="px-6 py-3.5">Registered Date</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRegistrations.map((registration) => (
                  <tr
                    key={registration.id}
                    onClick={() => setSelectedRegistration(registration)}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer transition-colors"
                  >
                    <td className="px-6 py-4 font-mono font-medium text-slate-900 dark:text-white">
                      {registration.indexNumber}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary dark:bg-primary-900/30 dark:text-primary-light text-xs font-bold">
                          {registration.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
                        </span>
                        <span className="font-medium text-slate-900 dark:text-white">
                          {registration.name}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {registration.sport}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(`${registration.registeredDate}T00:00:00`).toLocaleDateString("en-GB", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-6 py-4">
                      <StatusPill tone={registration.status === "Active" ? "success" : "danger"}>
                        {registration.status}
                      </StatusPill>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        aria-label={`View ${registration.name}'s registration`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedRegistration(registration);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-dark transition-colors"
                      >
                        View <Icon name="chevron" size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="py-12">
            <EmptyState
              icon="search"
              title="No registrations found"
              description="Try another student, sport, or status filter."
              action={
                <Button variant="ghost" onClick={handleClearFilters}>
                  Clear filters
                </Button>
              }
            />
          </div>
        )}
      </section>

      {/* Details Modal */}
      <Modal
        isOpen={Boolean(selectedRegistration)}
        onClose={() => setSelectedRegistration(null)}
        ariaLabelledBy="system-registration-detail-title"
        size="md"
      >
        {selectedRegistration && (
          <div>
            <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <span className="text-xs font-semibold uppercase tracking-wider text-primary dark:text-primary-light">
                  System registration
                </span>
                <h2 id="system-registration-detail-title" className="text-xl font-bold text-slate-900 dark:text-white">
                  Registration Details
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close registration details"
                onClick={() => setSelectedRegistration(null)}
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Icon name="x" size={19} />
              </button>
            </header>

            <div className="pt-5 space-y-5">
              <div className="flex items-center gap-4 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary text-white text-base font-bold">
                  {selectedRegistration.name.split(" ").map((part) => part[0]).slice(0, 2).join("")}
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {selectedRegistration.name}
                  </h3>
                  <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {selectedRegistration.indexNumber}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/70 bg-slate-50/50 px-4 py-1 text-xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Sport</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{selectedRegistration.sport}</span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">University email</span>
                  <a
                    href={`mailto:${selectedRegistration.email}`}
                    className="flex items-center gap-1.5 text-primary hover:underline font-medium"
                  >
                    <Icon name="mail" size={14} />
                    <span>{selectedRegistration.email}</span>
                  </a>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Mobile</span>
                  <a
                    href={`tel:${selectedRegistration.mobile.replaceAll(" ", "")}`}
                    className="flex items-center gap-1.5 text-primary hover:underline font-medium"
                  >
                    <Icon name="phone" size={14} />
                    <span>{selectedRegistration.mobile}</span>
                  </a>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Registered date</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {new Date(`${selectedRegistration.registeredDate}T00:00:00`).toLocaleDateString("en-GB", {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })}
                  </span>
                </div>
                <div className="py-2.5 flex justify-between items-center">
                  <span className="text-slate-500 dark:text-slate-400">Status</span>
                  <StatusPill tone={selectedRegistration.status === "Active" ? "success" : "danger"}>
                    {selectedRegistration.status}
                  </StatusPill>
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 text-xs">
                <Icon name="shield" size={16} className="shrink-0 mt-0.5" />
                <p>This system-wide student data is restricted to authorized Super Administrators.</p>
              </div>

              <footer className="mt-2 flex justify-end border-t border-slate-100 pt-4 dark:border-slate-800">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelectedRegistration(null)}
                  type="button"
                >
                  Done
                </Button>
              </footer>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export { AllRegistrationsManagement };
