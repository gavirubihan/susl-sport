"use client";

import { useState, useEffect, useCallback } from "react";
import Button from "../ui/Button";
import IconButton from "../ui/IconButton";
import Dropdown from "../ui/Dropdown";
import Modal from "../ui/Modal";
import EmptyState from "../ui/EmptyState";
import { ResponsiveTableSkeleton } from "../ui/Skeleton";
import { useAdminReady } from "../layout/AdminAuthContext";
import Icon from "../icons/Icon";
import {
  exportRegistrationsCsv,
  listSportRegistrations,
  setRegistrationStatus,
} from "@/lib/services/registrations";
import { formatIsoDate, getInitials } from "@/lib/utils/sportIcon";
import type { RegistrationRecord, RegistrationStatus } from "@/lib/contracts/registrations";

export type RegistrationsManagementProps = {
  sport: string;
};

export default function RegistrationsManagement({ sport }: RegistrationsManagementProps) {
  const adminReady = useAdminReady();
  const sportId = sport.trim().toLowerCase().replace(/\s+/g, "-");
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedRegistration, setSelectedRegistration] = useState<RegistrationRecord | null>(null);

  const fetchPage = useCallback(
    async (cursor?: string) => {
      if (cursor) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setErrorMsg("");
      try {
        const res = await listSportRegistrations(sportId, {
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
    [sportId, statusFilter, query]
  );

  useEffect(() => {
    if (!adminReady) return;
    const timer = window.setTimeout(() => {
      void fetchPage();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [adminReady, fetchPage]);

  const updateStatus = async (regId: string, nextStatus: RegistrationStatus) => {
    setUpdatingId(regId);
    setErrorMsg("");
    try {
      await setRegistrationStatus(regId, nextStatus);
      const cancelledAt = nextStatus === "cancelled" ? new Date().toISOString() : null;
      setRegistrations((current) =>
        current.map((reg) =>
          reg.regId === regId ? { ...reg, status: nextStatus, cancelledAt } : reg
        )
      );
      setSelectedRegistration((current) =>
        current?.regId === regId ? { ...current, status: nextStatus, cancelledAt } : current
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update registration status.");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleExport = () => {
    const csv = exportRegistrationsCsv(registrations);
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${sportId}-registrations.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Sport Registrations
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review and manage verified student registrations for your assigned sport.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          disabled={registrations.length === 0}
          onClick={handleExport}
          className="gap-2 self-start sm:self-end"
        >
          <Icon name="download" size={16} />
          <span>Export CSV</span>
        </Button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          {errorMsg}
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative flex w-full flex-1 items-center sm:max-w-md">
          <span className="pointer-events-none absolute left-3.5 text-slate-500 dark:text-slate-400">
            <Icon name="search" size={17} />
          </span>
          <span className="sr-only">Search registrations</span>
          <input
            type="search"
            className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-base text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 focus:border-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-700/20 md:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            placeholder="Search by index number or name"
            onChange={(event) => setQuery(event.target.value)}
            value={query}
          />
          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-1.5 grid size-8 cursor-pointer place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            >
              <Icon name="x" size={15} />
            </button>
          )}
        </label>

        <div className="flex w-full items-center gap-2 text-xs font-medium text-slate-500 sm:w-auto sm:shrink-0 dark:text-slate-400">
          <span className="shrink-0">Status</span>
          <Dropdown
            ariaLabel="Filter by status"
            containerClassName="w-full sm:w-44"
            fullWidth
            onChange={setStatusFilter}
            options={[
              { value: "all", label: "All statuses" },
              { value: "active", label: "Active" },
              { value: "waitlisted", label: "Waitlisted" },
              { value: "cancelled", label: "Cancelled" },
            ]}
            size="sm"
            value={statusFilter}
          />
        </div>
      </div>

      {/* Registrations Table Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-6 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
          <span>
            <strong className="text-slate-900 dark:text-slate-100">{registrations.length}</strong>{" "}
            registration{registrations.length === 1 ? "" : "s"} loaded
          </span>
          {(query || statusFilter !== "all") && (
            <button
              className="cursor-pointer font-semibold text-primary-700 hover:underline dark:text-primary-400"
              onClick={() => {
                setQuery("");
                setStatusFilter("all");
              }}
              type="button"
            >
              Clear filters
            </button>
          )}
        </div>

        {loading ? (
          <ResponsiveTableSkeleton
            rows={4}
            headers={[
              "Index Number",
              "Name",
              "Faculty",
              "Email",
              "Mobile",
              "Registered Date",
              "Status",
              { label: "Actions", align: "right" },
            ]}
          />
        ) : registrations.length ? (
          <>
            {/* Mobile card list */}
            <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {registrations.map((registration) => (
                <li key={registration.regId} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-50 text-xs font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                        {getInitials(registration.fullName || registration.indexNo)}
                      </span>
                      <div className="min-w-0">
                        <strong className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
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
                      onChange={(value) =>
                        void updateStatus(registration.regId, value as RegistrationStatus)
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
                  <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">{formatIsoDate(registration.registeredAt)}</span>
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
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/30 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/20 dark:text-slate-400">
                  <tr>
                    <th className="px-6 py-3.5">Index Number</th>
                    <th className="px-6 py-3.5">Name</th>
                    <th className="px-6 py-3.5">Faculty</th>
                    <th className="px-6 py-3.5">Email</th>
                    <th className="px-6 py-3.5">Mobile</th>
                    <th className="px-6 py-3.5">Registered Date</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
                  {registrations.map((registration) => (
                    <tr
                      key={registration.regId}
                      onClick={() => setSelectedRegistration(registration)}
                      className="cursor-pointer transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-6 py-3.5 font-mono font-bold text-slate-900 dark:text-slate-100">
                        {registration.indexNo}
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary-50 text-xs font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                            {getInitials(registration.fullName || registration.indexNo)}
                          </span>
                          <span className="font-semibold text-slate-800 dark:text-slate-200">
                            {registration.fullName}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-slate-600 dark:text-slate-300">
                        {registration.faculty || "—"}
                      </td>
                      <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400">
                        {registration.universityEmail}
                      </td>
                      <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400">
                        +94 {registration.phone}
                      </td>
                      <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400">
                        {formatIsoDate(registration.registeredAt)}
                      </td>
                      <td className="px-6 py-3.5" onClick={(e) => e.stopPropagation()}>
                        <Dropdown
                          ariaLabel={`Change status for ${registration.fullName}`}
                          disabled={updatingId === registration.regId}
                          onChange={(value) =>
                            void updateStatus(registration.regId, value as RegistrationStatus)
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
                      <td className="px-6 py-3.5 text-right">
                        <IconButton
                          label={`View details for ${registration.fullName}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            setSelectedRegistration(registration);
                          }}
                        >
                          <Icon name="chevron" size={16} />
                        </IconButton>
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
                  {loadingMore ? "Loading..." : "Load More"}
                </Button>
              </div>
            )}
          </>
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
                  setStatusFilter("all");
                }}
              >
                Clear filters
              </Button>
            }
          />
        )}
      </section>

      <p className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Icon name="shield" size={14} />
        <span>This data is private and only visible to assigned administrators</span>
      </p>

      {/* Private Student Record Modal */}
      <Modal
        isOpen={Boolean(selectedRegistration)}
        onClose={() => setSelectedRegistration(null)}
        ariaLabelledBy="registration-detail-title"
        size="md"
      >
        {selectedRegistration && (
          <div>
            <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                  Private student record
                </span>
                <h2
                  id="registration-detail-title"
                  className="text-xl font-bold text-slate-900 dark:text-slate-100"
                >
                  Registration Details
                </h2>
              </div>
              <button
                aria-label="Close registration details"
                className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                onClick={() => setSelectedRegistration(null)}
                type="button"
              >
                <Icon name="x" size={19} />
              </button>
            </header>

            <div className="flex flex-col gap-5 pt-5">
              <div className="flex items-center gap-3">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary-100 text-sm font-bold text-primary-800 dark:bg-primary-950 dark:text-primary-300">
                  {getInitials(selectedRegistration.fullName || selectedRegistration.indexNo)}
                </span>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                    {selectedRegistration.fullName}
                  </h3>
                  <p className="font-mono text-xs text-slate-500 dark:text-slate-400">
                    {selectedRegistration.indexNo}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs dark:border-slate-800 dark:bg-slate-800/40">
                <div>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">Faculty</span>
                  <strong className="font-semibold text-slate-800 dark:text-slate-200">
                    {selectedRegistration.faculty || "Not specified"}
                  </strong>
                </div>
                <div>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">University email</span>
                  <a
                    href={`mailto:${selectedRegistration.universityEmail}`}
                    className="flex items-center gap-1.5 font-semibold text-primary-700 hover:underline dark:text-primary-400"
                  >
                    <Icon name="mail" size={15} /> {selectedRegistration.universityEmail}
                  </a>
                </div>
                <div>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">Mobile number</span>
                  <a
                    href={`tel:+94${selectedRegistration.phone}`}
                    className="flex items-center gap-1.5 font-semibold text-primary-700 hover:underline dark:text-primary-400"
                  >
                    <Icon name="phone" size={15} /> +94 {selectedRegistration.phone}
                  </a>
                </div>
                <div>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">Registered date</span>
                  <strong className="font-bold text-slate-800 dark:text-slate-200">
                    {formatIsoDate(selectedRegistration.registeredAt, {
                      day: "2-digit",
                      month: "long",
                      year: "numeric",
                    })}
                  </strong>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span
                  className="text-xs font-semibold text-slate-600 dark:text-slate-400"
                  id="changeStatusLabel"
                >
                  Registration status
                </span>
                <Dropdown
                  ariaLabelledBy="changeStatusLabel"
                  disabled={updatingId === selectedRegistration.regId}
                  fullWidth
                  id="changeStatusSelect"
                  onChange={(value) =>
                    void updateStatus(selectedRegistration.regId, value as RegistrationStatus)
                  }
                  options={[
                    { value: "active", label: "Active" },
                    { value: "waitlisted", label: "Waitlisted" },
                    { value: "cancelled", label: "Cancelled" },
                  ]}
                  size="md"
                  value={selectedRegistration.status}
                />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Changing this status updates the student&apos;s registration immediately.
                </p>
              </div>

              <div className="flex items-center gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                <Icon name="shield" size={16} className="shrink-0" />
                <p>Handle student contact information according to university privacy policy.</p>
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

export { RegistrationsManagement };
