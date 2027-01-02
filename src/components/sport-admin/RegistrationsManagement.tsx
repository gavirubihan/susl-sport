"use client";

import { useState, useEffect, useCallback } from "react";
import Button from "../ui/Button";
import IconButton from "../ui/IconButton";
import Dropdown from "../ui/Dropdown";
import Modal from "../ui/Modal";
import EmptyState from "../ui/EmptyState";
import { ResponsiveTableSkeleton } from "../ui/Skeleton";
import { useAdminReady } from "../layout/AdminAuthContext";
import { useAuth } from "@/hooks/useAuth";
import Icon from "../icons/Icon";
import {
  exportRegistrationsCsv,
  listSportRegistrations,
  setRegistrationStatus,
} from "@/lib/services/registrations";
import { assignAdmin, listAssignments, revokeAdmin } from "@/lib/services/assignments";
import { formatIsoDate, getInitials } from "@/lib/utils/sportIcon";
import type { RegistrationRecord, RegistrationStatus } from "@/lib/contracts/registrations";

export type RegistrationsManagementProps = {
  sport: string;
};

export default function RegistrationsManagement({ sport }: RegistrationsManagementProps) {
  const adminReady = useAdminReady();
  const { isSuperAdmin } = useAuth();
  const sportId = sport.trim().toLowerCase().replace(/\s+/g, "-");
  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");
  const [selectedRegistration, setSelectedRegistration] = useState<RegistrationRecord | null>(null);

  const [activeAdminIndexes, setActiveAdminIndexes] = useState<Set<string>>(() => new Set());
  const [promoteTarget, setPromoteTarget] = useState<RegistrationRecord | null>(null);
  const [promoting, setPromoting] = useState(false);
  const [promoteError, setPromoteError] = useState("");
  const [promoteSuccess, setPromoteSuccess] = useState("");

  const [revokeTarget, setRevokeTarget] = useState<RegistrationRecord | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState("");

  useEffect(() => {
    if (!adminReady) return;
    let mounted = true;
    listAssignments({ sportId, status: "active" })
      .then((records) => {
        if (!mounted) return;
        setActiveAdminIndexes(
          new Set(records.map((r) => r.indexNo.trim().toUpperCase()).filter(Boolean))
        );
      })
      .catch((err) => {
        console.warn("Failed to load active sport admins:", err);
      });
    return () => {
      mounted = false;
    };
  }, [adminReady, sportId]);

  const sportLabel = sportId
    .split("-")
    .map((part) => (part ? part[0].toUpperCase() + part.slice(1) : ""))
    .join(" ");

  const handleConfirmPromote = async () => {
    if (!promoteTarget || promoting) return;
    setPromoting(true);
    setPromoteError("");
    setPromoteSuccess("");
    try {
      await assignAdmin(promoteTarget.indexNo, sportId);
      const upperIndex = promoteTarget.indexNo.trim().toUpperCase();
      setActiveAdminIndexes((prev) => new Set(prev).add(upperIndex));
      setPromoteSuccess(
        `${promoteTarget.fullName} has been promoted to ${sportLabel} Sport Admin. Access activates automatically on next tab focus or sign-in.`
      );
      setPromoteTarget(null);
    } catch (err) {
      setPromoteError(
        err instanceof Error ? err.message : "Failed to promote student to Sport Admin."
      );
    } finally {
      setPromoting(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget || revoking) return;
    setRevoking(true);
    setRevokeError("");
    setPromoteSuccess("");
    try {
      await revokeAdmin(revokeTarget.indexNo, sportId);
      const upperIndex = revokeTarget.indexNo.trim().toUpperCase();
      setActiveAdminIndexes((prev) => {
        const next = new Set(prev);
        next.delete(upperIndex);
        return next;
      });
      setPromoteSuccess(
        `Revoked ${sportLabel} Sport Admin access for ${revokeTarget.fullName}. Their session has been invalidated.`
      );
      setRevokeTarget(null);
    } catch (err) {
      setRevokeError(
        err instanceof Error ? err.message : "Failed to revoke Sport Admin access."
      );
    } finally {
      setRevoking(false);
    }
  };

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

  const visibleRegistrations = registrations.filter((reg) => {
    if (genderFilter === "all") return true;
    return reg.gender === genderFilter;
  });

  const handleExport = () => {
    const csv = exportRegistrationsCsv(visibleRegistrations);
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
            className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-900 shadow-xs transition-colors placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/12 sm:h-11 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-200 dark:focus:ring-slate-200/15"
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

        <div className="flex w-full flex-wrap items-center gap-2 text-xs font-medium text-slate-500 sm:w-auto sm:shrink-0 dark:text-slate-400">
          <Dropdown
            ariaLabel="Filter by gender"
            containerClassName="w-36"
            fullWidth
            onChange={setGenderFilter}
            options={[
              { value: "all", label: "All genders" },
              { value: "Male", label: "Male" },
              { value: "Female", label: "Female" },
            ]}
            size="sm"
            value={genderFilter}
          />
          <Dropdown
            ariaLabel="Filter by status"
            containerClassName="w-40"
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

      {promoteSuccess && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-300"
        >
          <span className="flex items-center gap-2">
            <Icon name="check" size={16} className="shrink-0" />
            <span>{promoteSuccess}</span>
          </span>
          <button
            aria-label="Dismiss notification"
            className="cursor-pointer rounded p-1 text-emerald-700 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/60"
            onClick={() => setPromoteSuccess("")}
            type="button"
          >
            <Icon name="x" size={14} />
          </button>
        </div>
      )}

      {/* Registrations Table Card */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-6 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
          <span>
            <strong className="text-slate-900 dark:text-slate-100">{visibleRegistrations.length}</strong>{" "}
            registration{visibleRegistrations.length === 1 ? "" : "s"} loaded
          </span>
          {(query || statusFilter !== "all" || genderFilter !== "all") && (
            <button
              className="cursor-pointer font-semibold text-primary-700 hover:underline dark:text-primary-400"
              onClick={() => {
                setQuery("");
                setStatusFilter("all");
                setGenderFilter("all");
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
              "Student",
              "Contact",
              "Registered",
              "Status",
              { label: "Action", align: "right" },
            ]}
          />
        ) : visibleRegistrations.length ? (
          <>
            {/* Mobile card list */}
            <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {visibleRegistrations.map((registration) => (
                <li key={registration.regId} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-50 text-xs font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                        {getInitials(registration.fullName || registration.indexNo)}
                      </span>
                      <div className="min-w-0">
                        <strong className="flex flex-wrap items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-slate-100">
                          <span className="truncate">{registration.fullName}</span>
                          {activeAdminIndexes.has(registration.indexNo.trim().toUpperCase()) && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-bold text-primary-700 dark:bg-primary-950/70 dark:text-primary-300">
                              <Icon name="shield" size={10} />
                              <span>Sport Admin</span>
                            </span>
                          )}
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
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/40 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-400">
                  <tr>
                    <th className="whitespace-nowrap px-5 py-3">Student</th>
                    <th className="whitespace-nowrap px-4 py-3">Contact</th>
                    <th className="whitespace-nowrap px-4 py-3">Registered</th>
                    <th className="whitespace-nowrap px-4 py-3">Status</th>
                    <th className="whitespace-nowrap px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
                  {visibleRegistrations.map((registration) => {
                    const isAdmin = activeAdminIndexes.has(
                      registration.indexNo.trim().toUpperCase()
                    );
                    return (
                      <tr
                        key={registration.regId}
                        onClick={() => setSelectedRegistration(registration)}
                        className="cursor-pointer transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2 whitespace-nowrap">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {registration.fullName}
                            </span>
                            {isAdmin && (
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-bold leading-none text-primary-700 dark:bg-primary-950/70 dark:text-primary-300">
                                <Icon name="shield" size={10} />
                                <span>Admin</span>
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 whitespace-nowrap text-xs text-slate-500 dark:text-slate-400">
                            <span className="font-mono font-medium">{registration.indexNo}</span>
                            {registration.faculty ? ` · ${registration.faculty}` : ""}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="whitespace-nowrap text-xs text-slate-700 dark:text-slate-300">
                            {registration.universityEmail}
                          </div>
                          <div className="mt-0.5 whitespace-nowrap font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400">
                            +94 {registration.phone}
                          </div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-slate-500 dark:text-slate-400">
                          {formatIsoDate(registration.registeredAt)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3" onClick={(e) => e.stopPropagation()}>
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
                        <td className="whitespace-nowrap px-5 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {registration.status === "active" && !isAdmin && (
                              <button
                                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-primary-700 transition-colors hover:border-primary-300 hover:bg-primary-50/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/30 dark:border-slate-700 dark:bg-slate-800 dark:text-primary-300 dark:hover:border-primary-700 dark:hover:bg-primary-950/40"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setPromoteError("");
                                  setPromoteTarget(registration);
                                }}
                                type="button"
                              >
                                <Icon name="shield" size={13} />
                                <span>Promote</span>
                              </button>
                            )}
                            {isSuperAdmin && isAdmin && (
                              <button
                                className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-red-200/80 bg-red-50/50 px-2.5 text-xs font-semibold text-red-600 transition-colors hover:border-red-300 hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-400 dark:hover:bg-red-950/60"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setRevokeError("");
                                  setRevokeTarget(registration);
                                }}
                                type="button"
                              >
                                <Icon name="trash" size={13} />
                                <span>Revoke</span>
                              </button>
                            )}
                            <IconButton
                              label={`View details for ${registration.fullName}`}
                              onClick={(event) => {
                                event.stopPropagation();
                                setSelectedRegistration(registration);
                              }}
                            >
                              <Icon name="chevron" size={16} />
                            </IconButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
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
                  <span className="block text-xs text-slate-500 dark:text-slate-400">Gender</span>
                  <strong className="font-semibold text-slate-800 dark:text-slate-200">
                    {selectedRegistration.gender || "Not specified"}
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

              <footer className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
                <div className="flex flex-wrap items-center gap-2">
                  {activeAdminIndexes.has(selectedRegistration.indexNo.trim().toUpperCase()) ? (
                    isSuperAdmin ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                        onClick={() => {
                          const target = selectedRegistration;
                          setSelectedRegistration(null);
                          setRevokeError("");
                          setRevokeTarget(target);
                        }}
                        type="button"
                      >
                        <Icon name="trash" size={14} />
                        <span>Revoke Admin</span>
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-700 dark:bg-primary-950/70 dark:text-primary-300">
                        <Icon name="shield" size={14} />
                        <span>Already Sport Admin</span>
                      </span>
                    )
                  ) : (
                    selectedRegistration.status === "active" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          const target = selectedRegistration;
                          setSelectedRegistration(null);
                          setPromoteError("");
                          setPromoteTarget(target);
                        }}
                        type="button"
                      >
                        <Icon name="shield" size={14} />
                        <span>Promote to Admin</span>
                      </Button>
                    )
                  )}
                </div>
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

      {/* Promote to Sport Admin Confirmation Modal */}
      <Modal
        isOpen={Boolean(promoteTarget)}
        onClose={() => {
          if (!promoting) {
            setPromoteTarget(null);
            setPromoteError("");
          }
        }}
        ariaLabelledBy="promote-admin-title"
        size="sm"
      >
        {promoteTarget && (
          <div className="flex flex-col items-center text-center">
            <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
              <Icon name="shield" size={24} />
            </span>
            <h2
              id="promote-admin-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              Promote to Sport Admin?
            </h2>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Promote{" "}
              <strong className="text-slate-900 dark:text-slate-100">
                {promoteTarget.fullName}
              </strong>{" "}
              (<span className="font-mono">{promoteTarget.indexNo}</span>) to manage{" "}
              <strong className="text-slate-900 dark:text-slate-100">{sportLabel}</strong>?
            </p>
            <p className="mt-3 rounded-lg bg-amber-50 p-3 text-left text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
              This grants full Sport Admin access to {sportLabel} (details, roster, timetable,
              events, registrations, and promoting co-admins). Only a Super Admin can revoke this
              access.
            </p>

            {promoteError && (
              <p
                role="alert"
                className="mt-3 w-full rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
              >
                {promoteError}
              </p>
            )}

            <div className="mt-5 flex w-full justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <Button
                variant="ghost"
                size="sm"
                disabled={promoting}
                onClick={() => {
                  setPromoteTarget(null);
                  setPromoteError("");
                }}
                type="button"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={promoting}
                onClick={() => void handleConfirmPromote()}
                type="button"
              >
                {promoting ? "Promoting..." : "Confirm Promotion"}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Revoke Sport Admin Confirmation Modal (Super Admin only) */}
      <Modal
        isOpen={Boolean(revokeTarget)}
        onClose={() => {
          if (!revoking) {
            setRevokeTarget(null);
            setRevokeError("");
          }
        }}
        ariaLabelledBy="revoke-admin-title"
        size="sm"
      >
        {revokeTarget && (
          <div className="flex flex-col items-center text-center">
            <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400">
              <Icon name="trash" size={24} />
            </span>
            <h2
              id="revoke-admin-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              Revoke Sport Admin?
            </h2>
            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Remove{" "}
              <strong className="text-slate-900 dark:text-slate-100">
                {revokeTarget.fullName}
              </strong>{" "}
              (<span className="font-mono">{revokeTarget.indexNo}</span>) as Sport Admin for{" "}
              <strong className="text-slate-900 dark:text-slate-100">{sportLabel}</strong>?
            </p>
            <small className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Their {sportLabel} management access ends immediately and their refresh tokens will be
              revoked.
            </small>

            {revokeError && (
              <p
                role="alert"
                className="mt-3 w-full rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
              >
                {revokeError}
              </p>
            )}

            <div className="mt-5 flex w-full justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <Button
                variant="ghost"
                size="sm"
                disabled={revoking}
                onClick={() => {
                  setRevokeTarget(null);
                  setRevokeError("");
                }}
                type="button"
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={revoking}
                onClick={() => void handleConfirmRevoke()}
                type="button"
              >
                {revoking ? "Revoking..." : "Confirm Revoke"}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export { RegistrationsManagement };
