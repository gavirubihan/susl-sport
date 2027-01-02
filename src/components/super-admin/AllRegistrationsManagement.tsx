"use client";

import { useState, useEffect, useCallback } from "react";
import Icon from "@/components/icons/Icon";
import Dropdown from "@/components/ui/Dropdown";
import Modal from "@/components/ui/Modal";
import StatusPill from "@/components/ui/StatusPill";
import EmptyState from "@/components/ui/EmptyState";
import Button from "@/components/ui/Button";
import { ResponsiveTableSkeleton } from "@/components/ui/Skeleton";
import { useAdminReady } from "@/components/layout/AdminAuthContext";
import {
  exportRegistrationsCsv,
  listAllRegistrations,
  setRegistrationStatus,
} from "@/lib/services/registrations";
import {
  getSystemTotals,
  listAllSportsAdmin,
  type SystemTotals,
} from "@/lib/services/sportsAdmin";
import { formatIsoDate, getInitials } from "@/lib/utils/sportIcon";
import type { RegistrationRecord, RegistrationStatus } from "@/lib/contracts/registrations";
import type { ManagedSport } from "@/lib/contracts/sports";

function statusTone(status: RegistrationStatus): "success" | "warning" | "danger" {
  if (status === "active") return "success";
  if (status === "waitlisted") return "warning";
  return "danger";
}

function formatStatusLabel(status: RegistrationStatus): string {
  if (status === "active") return "Active";
  if (status === "waitlisted") return "Waitlisted";
  return "Cancelled";
}

export default function AllRegistrationsManagement() {
  const adminReady = useAdminReady();
  const [sports, setSports] = useState<ManagedSport[]>([]);
  const [totals, setTotals] = useState<SystemTotals>({
    totalSports: 0,
    activeSports: 0,
    activeRegistrations: 0,
    activeStudents: 0,
    activeAssignments: 0,
  });

  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [sportFilter, setSportFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");
  const [selectedRegistration, setSelectedRegistration] = useState<RegistrationRecord | null>(null);

  const sportNameBySlug = new Map(sports.map((s) => [s.slug, s.name]));

  useEffect(() => {
    if (!adminReady) return;
    let mounted = true;
    Promise.all([listAllSportsAdmin(), getSystemTotals()])
      .then(([sportsList, sysTotals]) => {
        if (!mounted) return;
        setSports(sportsList);
        setTotals(sysTotals);
      })
      .catch((err) => {
        if (mounted) {
          setErrorMsg(err instanceof Error ? err.message : "Failed to load metadata.");
        }
      });
    return () => {
      mounted = false;
    };
  }, [adminReady]);

  const fetchPage = useCallback(
    async (cursor?: string) => {
      if (cursor) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setErrorMsg("");

      try {
        const res = await listAllRegistrations({
          sportId: sportFilter !== "all" ? sportFilter : undefined,
          status:
            statusFilter !== "all" ? (statusFilter as RegistrationStatus) : undefined,
          search: query.trim() || undefined,
          cursor,
          pageSize: 25,
        });
        setRegistrations((prev) => (cursor ? [...prev, ...res.items] : res.items));
        setNextCursor(res.nextCursor);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Failed to load registrations.");
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [sportFilter, statusFilter, query]
  );

  useEffect(() => {
    if (!adminReady) return;
    const timer = window.setTimeout(() => {
      void fetchPage();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [adminReady, fetchPage]);

  const handleStatusUpdate = async (regId: string, nextStatus: RegistrationStatus) => {
    setUpdatingId(regId);
    setErrorMsg("");
    try {
      await setRegistrationStatus(regId, nextStatus);
      const cancelledAt = nextStatus === "cancelled" ? new Date().toISOString() : null;
      setRegistrations((prev) =>
        prev.map((row) =>
          row.regId === regId ? { ...row, status: nextStatus, cancelledAt } : row
        )
      );
      setSelectedRegistration((prev) =>
        prev?.regId === regId ? { ...prev, status: nextStatus, cancelledAt } : prev
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update registration status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const visibleRegistrations = registrations.filter((reg) => {
    if (genderFilter === "all") return true;
    return reg.gender === genderFilter;
  });

  const handleExport = () => {
    const csv = exportRegistrationsCsv(visibleRegistrations);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "all-sport-registrations.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleClearFilters = () => {
    setQuery("");
    setSportFilter("all");
    setStatusFilter("all");
    setGenderFilter("all");
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            All Registrations
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review student registrations across every university sport.
          </p>
        </div>
        <Button
          variant="ghost"
          onClick={handleExport}
          disabled={registrations.length === 0}
          className="gap-2 self-start sm:self-auto"
        >
          <Icon name="download" size={17} />
          <span>Export CSV</span>
        </Button>
      </div>

      {/* Summary strip */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs md:grid-cols-3 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300">
            <Icon name="people" size={20} />
          </span>
          <div>
            <strong className="block text-xl font-bold text-slate-900 dark:text-white">
              {totals.activeRegistrations.toLocaleString()}
            </strong>
            <span className="text-xs text-slate-500 dark:text-slate-400">Active registrations</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-400">
            <Icon name="shield" size={20} />
          </span>
          <div>
            <strong className="block text-xl font-bold text-slate-900 dark:text-white">
              {totals.activeStudents.toLocaleString()}
            </strong>
            <span className="text-xs text-slate-500 dark:text-slate-400">Verified students</span>
          </div>
        </div>
        <div className="flex items-center border-t border-slate-100 pt-3 text-xs text-slate-500 md:border-l md:border-t-0 md:pl-4 md:pt-0 dark:border-slate-800 dark:text-slate-400">
          <p>
            Across{" "}
            <strong className="font-semibold text-slate-700 dark:text-slate-300">
              {totals.activeSports} active sports
            </strong>{" "}
            ({totals.totalSports} total)
          </p>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
        <label className="relative flex w-full flex-1 items-center">
          <Icon
            name="search"
            size={17}
            className="pointer-events-none absolute left-3.5 text-slate-500 dark:text-slate-400"
          />
          <input
            aria-label="Search registrations"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by index number or name..."
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/12 sm:h-11 dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-slate-200 dark:focus:ring-slate-200/15"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-1.5 grid size-8 cursor-pointer place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              <Icon name="x" size={15} />
            </button>
          )}
        </label>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:flex md:shrink-0">
          <Dropdown
            ariaLabel="Filter by sport"
            containerClassName="w-full md:w-44"
            fullWidth
            onChange={setSportFilter}
            options={[
              { value: "all", label: "All Sports" },
              ...sports.map((s) => ({ value: s.slug, label: s.name })),
            ]}
            size="md"
            value={sportFilter}
          />
          <Dropdown
            ariaLabel="Filter by gender"
            containerClassName="w-full md:w-36"
            fullWidth
            onChange={setGenderFilter}
            options={[
              { value: "all", label: "All Genders" },
              { value: "Male", label: "Male" },
              { value: "Female", label: "Female" },
            ]}
            size="md"
            value={genderFilter}
          />
          <Dropdown
            ariaLabel="Filter by status"
            containerClassName="w-full md:w-40"
            fullWidth
            onChange={setStatusFilter}
            options={[
              { value: "all", label: "All Statuses" },
              { value: "active", label: "Active" },
              { value: "waitlisted", label: "Waitlisted" },
              { value: "cancelled", label: "Cancelled" },
            ]}
            size="md"
            value={statusFilter}
          />
        </div>
      </div>

      {/* Table Card */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 px-4 py-3.5 sm:px-6 dark:border-slate-800 dark:bg-slate-900/50">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            <strong className="font-semibold text-slate-700 dark:text-slate-200">
              {visibleRegistrations.length}
            </strong>{" "}
            record{visibleRegistrations.length === 1 ? "" : "s"} loaded
          </span>
          {(query || sportFilter !== "all" || statusFilter !== "all" || genderFilter !== "all") && (
            <button
              onClick={handleClearFilters}
              type="button"
              className="cursor-pointer text-xs font-medium text-primary-700 hover:underline dark:text-primary-400"
            >
              Clear filters
            </button>
          )}
        </div>

        {loading ? (
          <ResponsiveTableSkeleton
            rows={5}
            headers={[
              "Index Number",
              "Name",
              "Faculty",
              "Sport",
              "Registered Date",
              "Status",
              { label: "Actions", align: "right" },
            ]}
          />
        ) : visibleRegistrations.length > 0 ? (
          <>
            {/* Mobile card list */}
            <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {visibleRegistrations.map((registration) => (
                <li key={registration.regId} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-bold text-primary-700 dark:bg-primary-950/60 dark:text-primary-300">
                        {getInitials(registration.fullName || registration.indexNo)}
                      </span>
                      <div className="min-w-0">
                        <strong className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {registration.fullName}
                        </strong>
                        <span className="block truncate font-mono text-xs text-slate-500 dark:text-slate-400">
                          {registration.indexNo}
                        </span>
                        {registration.faculty && (
                          <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                            {registration.faculty}
                          </span>
                        )}
                      </div>
                    </div>
                    <Dropdown
                      ariaLabel={`Change status for ${registration.fullName}`}
                      disabled={updatingId === registration.regId}
                      onChange={(val) =>
                        void handleStatusUpdate(registration.regId, val as RegistrationStatus)
                      }
                      options={[
                        { value: "active", label: "Active" },
                        { value: "waitlisted", label: "Waitlisted" },
                        { value: "cancelled", label: "Cancelled" },
                      ]}
                      size="xs"
                      tone={
                        registration.status === "active"
                          ? "success"
                          : registration.status === "cancelled"
                          ? "danger"
                          : "neutral"
                      }
                      value={registration.status}
                      variant="pill"
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {sportNameBySlug.get(registration.sportId) ?? registration.sportId}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedRegistration(registration)}
                      className="inline-flex min-h-9 cursor-pointer items-center gap-1 font-semibold text-primary-700 dark:text-primary-400"
                    >
                      <span>View details</span>
                      <Icon name="chevron" size={14} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-400">
                    <th className="px-6 py-3.5">Index Number</th>
                    <th className="px-6 py-3.5">Name</th>
                    <th className="px-6 py-3.5">Faculty</th>
                    <th className="px-6 py-3.5">Sport</th>
                    <th className="px-6 py-3.5">Registered Date</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {visibleRegistrations.map((registration) => (
                    <tr
                      key={registration.regId}
                      onClick={() => setSelectedRegistration(registration)}
                      className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/50"
                    >
                      <td className="px-6 py-4 font-mono font-medium text-slate-900 dark:text-white">
                        {registration.indexNo}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary-50 text-xs font-bold text-primary-700 dark:bg-primary-950/60 dark:text-primary-300">
                            {getInitials(registration.fullName || registration.indexNo)}
                          </span>
                          <span className="font-medium text-slate-900 dark:text-white">
                            {registration.fullName}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-600 dark:text-slate-300">
                        {registration.faculty || "—"}
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {sportNameBySlug.get(registration.sportId) ?? registration.sportId}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-6 py-4 text-slate-500 dark:text-slate-400">
                        {formatIsoDate(registration.registeredAt)}
                      </td>
                      <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                        <Dropdown
                          ariaLabel={`Change status for ${registration.fullName}`}
                          disabled={updatingId === registration.regId}
                          onChange={(val) =>
                            void handleStatusUpdate(registration.regId, val as RegistrationStatus)
                          }
                          options={[
                            { value: "active", label: "Active" },
                            { value: "waitlisted", label: "Waitlisted" },
                            { value: "cancelled", label: "Cancelled" },
                          ]}
                          size="xs"
                          tone={
                            registration.status === "active"
                              ? "success"
                              : registration.status === "cancelled"
                              ? "danger"
                              : "neutral"
                          }
                          value={registration.status}
                          variant="pill"
                        />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <button
                          type="button"
                          aria-label={`View ${registration.fullName}'s registration`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedRegistration(registration);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-primary-700 transition-colors hover:text-primary-800 dark:text-primary-400"
                        >
                          View <Icon name="chevron" size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {nextCursor && (
              <div className="flex justify-center border-t border-slate-100 p-4 dark:border-slate-800">
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={loadingMore}
                  onClick={() => void fetchPage(nextCursor)}
                >
                  {loadingMore ? "Loading..." : "Load More Registrations"}
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className="py-12">
            <EmptyState
              icon="search"
              title="No registrations found"
              description="Try another student index number, sport, or status filter."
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
                <span className="text-xs font-semibold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                  System registration
                </span>
                <h2
                  id="system-registration-detail-title"
                  className="text-xl font-bold text-slate-900 dark:text-white"
                >
                  Registration Details
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close registration details"
                onClick={() => setSelectedRegistration(null)}
                className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              >
                <Icon name="x" size={19} />
              </button>
            </header>

            <div className="space-y-5 pt-5">
              <div className="flex items-center gap-4 rounded-xl border border-slate-200/60 bg-slate-50 p-4 dark:border-slate-700/60 dark:bg-slate-800/60">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-700 text-base font-bold text-white">
                  {getInitials(selectedRegistration.fullName || selectedRegistration.indexNo)}
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">
                    {selectedRegistration.fullName}
                  </h3>
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {selectedRegistration.indexNo}
                  </p>
                </div>
              </div>

              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/70 bg-slate-50/50 px-4 py-1 text-xs dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <span className="shrink-0 text-slate-500 dark:text-slate-400">Faculty</span>
                  <span className="text-right font-semibold text-slate-900 dark:text-white">
                    {selectedRegistration.faculty || "Not specified"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-4 py-2.5">
                  <span className="shrink-0 text-slate-500 dark:text-slate-400">Gender</span>
                  <span className="text-right font-semibold text-slate-900 dark:text-white">
                    {selectedRegistration.gender || "Not specified"}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">Sport</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {sportNameBySlug.get(selectedRegistration.sportId) ??
                      selectedRegistration.sportId}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">University email</span>
                  <a
                    href={`mailto:${selectedRegistration.universityEmail}`}
                    className="flex items-center gap-1.5 font-medium text-primary-700 hover:underline dark:text-primary-400"
                  >
                    <Icon name="mail" size={14} />
                    <span>{selectedRegistration.universityEmail}</span>
                  </a>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">Mobile</span>
                  <a
                    href={`tel:+94${selectedRegistration.phone}`}
                    className="flex items-center gap-1.5 font-medium text-primary-700 hover:underline dark:text-primary-400"
                  >
                    <Icon name="phone" size={14} />
                    <span>+94 {selectedRegistration.phone}</span>
                  </a>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">Registered date</span>
                  <span className="font-semibold text-slate-900 dark:text-white">
                    {formatIsoDate(selectedRegistration.registeredAt, {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2.5">
                  <span className="text-slate-500 dark:text-slate-400">Status</span>
                  <StatusPill tone={statusTone(selectedRegistration.status)}>
                    {formatStatusLabel(selectedRegistration.status)}
                  </StatusPill>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span
                  id="sysRegStatusLabel"
                  className="text-xs font-semibold text-slate-600 dark:text-slate-400"
                >
                  Update status
                </span>
                <Dropdown
                  ariaLabelledBy="sysRegStatusLabel"
                  disabled={updatingId === selectedRegistration.regId}
                  fullWidth
                  onChange={(val) =>
                    void handleStatusUpdate(selectedRegistration.regId, val as RegistrationStatus)
                  }
                  options={[
                    { value: "active", label: "Active" },
                    { value: "waitlisted", label: "Waitlisted" },
                    { value: "cancelled", label: "Cancelled" },
                  ]}
                  size="md"
                  value={selectedRegistration.status}
                />
              </div>

              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
                <Icon name="shield" size={16} className="mt-0.5 shrink-0" />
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
