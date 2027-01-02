"use client";

import { useState, useEffect, useCallback, type FormEvent } from "react";
import Button from "../ui/Button";
import Dropdown from "../ui/Dropdown";
import Modal from "../ui/Modal";
import StatusPill from "../ui/StatusPill";
import EmptyState from "../ui/EmptyState";
import { ResponsiveTableSkeleton } from "../ui/Skeleton";
import { useAdminReady } from "../layout/AdminAuthContext";
import Icon from "../icons/Icon";
import {
  assignAdmin,
  listAssignments,
  listStudentActiveRegisteredSportIds,
  revokeAdmin,
  searchStudents,
} from "@/lib/services/assignments";
import { listAllSportsAdmin } from "@/lib/services/sportsAdmin";
import { formatIsoDate, getInitials } from "@/lib/utils/sportIcon";
import type { AdminAssignmentRecord, StudentSearchHit } from "@/lib/contracts/assignments";
import type { ManagedSport } from "@/lib/contracts/sports";

type GroupedAssignment = {
  indexNo: string;
  adminName: string;
  assignedAt: string | null;
  sports: Array<{ sportId: string; sportName: string }>;
};

function groupAssignments(records: AdminAssignmentRecord[]): GroupedAssignment[] {
  const map = new Map<string, GroupedAssignment>();
  for (const r of records) {
    const existing = map.get(r.indexNo);
    if (!existing) {
      map.set(r.indexNo, {
        indexNo: r.indexNo,
        adminName: r.adminName || r.indexNo,
        assignedAt: r.assignedAt,
        sports: [{ sportId: r.sportId, sportName: r.sportName || r.sportId }],
      });
    } else {
      if (!existing.sports.some((s) => s.sportId === r.sportId)) {
        existing.sports.push({ sportId: r.sportId, sportName: r.sportName || r.sportId });
      }
      if (
        r.assignedAt &&
        (!existing.assignedAt || Date.parse(r.assignedAt) > Date.parse(existing.assignedAt))
      ) {
        existing.assignedAt = r.assignedAt;
      }
    }
  }
  return Array.from(map.values());
}

export default function AdminAssignmentsManagement() {
  const adminReady = useAdminReady();
  const [rawAssignments, setRawAssignments] = useState<AdminAssignmentRecord[]>([]);
  const [sports, setSports] = useState<ManagedSport[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");

  // Assign modal state
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [studentPrefix, setStudentPrefix] = useState("");
  const [searchResults, setSearchResults] = useState<StudentSearchHit[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<StudentSearchHit | null>(null);
  const [registeredSportIds, setRegisteredSportIds] = useState<string[]>([]);
  const [loadingRegisteredSports, setLoadingRegisteredSports] = useState(false);
  const [registeredSportsError, setRegisteredSportsError] = useState("");
  const [selectedSportIds, setSelectedSportIds] = useState<string[]>([]);
  const [assigning, setAssigning] = useState(false);
  const [assignError, setAssignError] = useState("");

  // Revoke modal state
  const [revokeTarget, setRevokeTarget] = useState<GroupedAssignment | null>(null);
  const [revokeSportId, setRevokeSportId] = useState("");
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const [assignmentsData, sportsData] = await Promise.all([
        listAssignments({ status: "active" }),
        listAllSportsAdmin(),
      ]);
      setRawAssignments(assignmentsData);
      setSports(sportsData);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load assignments.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!adminReady) return;
    void loadData();
  }, [adminReady, loadData]);

  // Debounced student index-number prefix search
  useEffect(() => {
    if (!assignModalOpen || selectedStudent) return;
    const trimmed = studentPrefix.trim().toUpperCase();
    if (!trimmed) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    const timer = window.setTimeout(() => {
      searchStudents(trimmed, 12)
        .then((hits) => setSearchResults(hits))
        .catch(() => setSearchResults([]))
        .finally(() => setSearching(false));
    }, 250);

    return () => window.clearTimeout(timer);
  }, [assignModalOpen, studentPrefix, selectedStudent]);

  // Fetch active sport registrations for the selected student so only eligible sports can be assigned
  useEffect(() => {
    if (!assignModalOpen || !selectedStudent) {
      setRegisteredSportIds([]);
      setLoadingRegisteredSports(false);
      setRegisteredSportsError("");
      setSelectedSportIds([]);
      return;
    }

    let cancelled = false;
    setLoadingRegisteredSports(true);
    setRegisteredSportsError("");
    setSelectedSportIds([]);

    listStudentActiveRegisteredSportIds(selectedStudent.indexNo)
      .then((ids) => {
        if (!cancelled) setRegisteredSportIds(ids);
      })
      .catch(() => {
        if (!cancelled) {
          setRegisteredSportIds([]);
          setRegisteredSportsError(
            "Could not verify this student's registered sports. Please try again."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRegisteredSports(false);
      });

    return () => {
      cancelled = true;
    };
  }, [assignModalOpen, selectedStudent]);

  const grouped = groupAssignments(rawAssignments);
  const sportNameBySlug = new Map(sports.map((s) => [s.slug, s.name]));
  const alreadyAssignedSportIds = new Set(
    rawAssignments
      .filter((a) => selectedStudent && a.indexNo === selectedStudent.indexNo)
      .map((a) => a.sportId)
  );
  const registeredSports = sports.filter((s) => registeredSportIds.includes(s.slug));
  const assignableSportOptions = registeredSports.map((s) => {
    const isAlreadyAssigned = alreadyAssignedSportIds.has(s.slug);
    return {
      value: s.slug,
      label: isAlreadyAssigned ? `${s.name} (Already assigned)` : s.name,
      disabled: isAlreadyAssigned,
    };
  });
  const hasAssignableSports = assignableSportOptions.some((opt) => !opt.disabled);

  const closeAssignModal = () => {
    if (assigning) return;
    setAssignModalOpen(false);
    setStudentPrefix("");
    setSearchResults([]);
    setSelectedStudent(null);
    setRegisteredSportIds([]);
    setLoadingRegisteredSports(false);
    setRegisteredSportsError("");
    setSelectedSportIds([]);
    setAssignError("");
  };

  const handleAssignSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedStudent || selectedSportIds.length === 0) return;

    setAssigning(true);
    setAssignError("");
    setNotice("");
    const failed: string[] = [];
    let succeeded = 0;

    for (const sportId of selectedSportIds) {
      try {
        await assignAdmin(selectedStudent.indexNo, sportId);
        succeeded += 1;
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed";
        failed.push(`${sportNameBySlug.get(sportId) ?? sportId}: ${msg}`);
      }
    }

    await loadData();
    setAssigning(false);

    if (failed.length > 0) {
      setAssignError(`Some assignments failed — ${failed.join("; ")}`);
      return;
    }

    setNotice(
      `Assigned ${selectedStudent.fullName} (${selectedStudent.indexNo}) to ${succeeded} sport${
        succeeded === 1 ? "" : "s"
      }. They can start managing immediately after signing in or refreshing the page.`
    );
    setAssignModalOpen(false);
    setStudentPrefix("");
    setSelectedStudent(null);
    setRegisteredSportIds([]);
    setLoadingRegisteredSports(false);
    setRegisteredSportsError("");
    setSelectedSportIds([]);
    window.setTimeout(() => setNotice(""), 6000);
  };

  const openRevoke = (assignment: GroupedAssignment) => {
    setRevokeTarget(assignment);
    setRevokeSportId(assignment.sports[0]?.sportId ?? "");
    setRevokeError("");
  };

  const confirmRevoke = async () => {
    if (!revokeTarget || !revokeSportId) return;
    setRevoking(true);
    setRevokeError("");
    try {
      await revokeAdmin(revokeTarget.indexNo, revokeSportId);
      setRevokeTarget(null);
      setRevokeSportId("");
      await loadData();
    } catch (err) {
      setRevokeError(err instanceof Error ? err.message : "Failed to revoke access.");
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Admin Assignments
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Control which verified students can administer each university sport.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => setAssignModalOpen(true)}
          size="sm"
          className="gap-2 self-start sm:self-end"
        >
          <Icon name="plus" size={17} />
          <span>Assign New Admin</span>
        </Button>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {loadError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          <span>{loadError}</span>
          <Button variant="ghost" size="sm" onClick={() => void loadData()}>
            Retry
          </Button>
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col items-start justify-between gap-1 border-b border-slate-100 bg-slate-50/60 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:items-center sm:px-6 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
          <span>
            <strong className="text-slate-900 dark:text-slate-100">{grouped.length}</strong>{" "}
            assigned administrator{grouped.length === 1 ? "" : "s"}
          </span>
          <span>
            {rawAssignments.length} active sport assignment{rawAssignments.length === 1 ? "" : "s"}
          </span>
        </div>

        {loading ? (
          <ResponsiveTableSkeleton
            rows={4}
            headers={[
              "Admin Name / Index",
              "Assigned Sport(s)",
              "Assigned Date",
              "Status",
              { label: "Actions", align: "right" },
            ]}
          />
        ) : grouped.length === 0 ? (
          <div className="p-8">
            <EmptyState
              icon="people"
              title="No sport administrators assigned"
              description="Assign verified students to help manage individual sports."
              action={
                <Button variant="primary" size="sm" onClick={() => setAssignModalOpen(true)}>
                  Assign New Admin
                </Button>
              }
            />
          </div>
        ) : (
          <>
            {/* Mobile card list */}
            <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
              {grouped.map((assignment) => (
                <li key={assignment.indexNo} className="px-4 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-50 text-xs font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                        {getInitials(assignment.adminName)}
                      </span>
                      <div className="min-w-0">
                        <strong className="block truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                          {assignment.adminName}
                        </strong>
                        <p className="mt-0.5 text-xs leading-snug text-slate-500 dark:text-slate-400">
                          <span className="font-mono">{assignment.indexNo}</span>
                          {" · Assigned "}
                          {formatIsoDate(assignment.assignedAt)}
                        </p>
                      </div>
                    </div>
                    <StatusPill tone="success" size="sm" className="shrink-0">
                      Active
                    </StatusPill>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-3 pl-12">
                    <div className="flex min-w-0 flex-wrap gap-1.5">
                      {assignment.sports.map((s) => (
                        <span
                          key={s.sportId}
                          className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        >
                          {s.sportName}
                        </span>
                      ))}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openRevoke(assignment)}
                      className="shrink-0 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <Icon name="trash" size={14} /> Revoke
                    </Button>
                  </div>
                </li>
              ))}
            </ul>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[620px] text-left text-sm">
                <thead className="border-b border-slate-100 bg-slate-50/30 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/20 dark:text-slate-400">
                  <tr>
                    <th className="px-6 py-3.5">Admin Name / Index</th>
                    <th className="px-6 py-3.5">Assigned Sport(s)</th>
                    <th className="px-6 py-3.5">Assigned Date</th>
                    <th className="px-6 py-3.5">Status</th>
                    <th className="px-6 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
                  {grouped.map((assignment) => (
                    <tr
                      key={assignment.indexNo}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-6 py-3.5">
                        <div className="flex items-center gap-3">
                          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-primary-50 text-xs font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                            {getInitials(assignment.adminName)}
                          </span>
                          <div>
                            <strong className="block font-bold text-slate-900 dark:text-slate-100">
                              {assignment.adminName}
                            </strong>
                            <small className="font-mono text-xs text-slate-500 dark:text-slate-400">
                              {assignment.indexNo}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="flex flex-wrap gap-1.5">
                          {assignment.sports.map((s) => (
                            <span
                              key={s.sportId}
                              className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            >
                              {s.sportName}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400">
                        {formatIsoDate(assignment.assignedAt)}
                      </td>
                      <td className="px-6 py-3.5">
                        <StatusPill tone="success" size="sm">
                          Active
                        </StatusPill>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openRevoke(assignment)}
                          className="text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                        >
                          <Icon name="trash" size={14} /> Revoke
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      {/* Assign Modal */}
      <Modal
        isOpen={assignModalOpen}
        onClose={closeAssignModal}
        size="md"
        ariaLabelledBy="assign-admin-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              Sport administration
            </span>
            <h2 id="assign-admin-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Assign New Admin
            </h2>
          </div>
          <button
            aria-label="Close assignment form"
            className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={closeAssignModal}
            type="button"
          >
            <Icon name="x" size={19} />
          </button>
        </header>

        <form onSubmit={handleAssignSubmit} className="py-4">
          <div className="flex flex-col gap-5">
            <div className="relative">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                Search Student by Index Number
              </label>
              <div className="relative mt-1">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 dark:text-slate-400">
                  <Icon name="search" size={16} />
                </span>
                <input
                  type="search"
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/12 sm:h-11 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-200 dark:focus:ring-slate-200/15"
                  placeholder="Type index prefix (e.g. 22CIS)"
                  value={
                    selectedStudent
                      ? `${selectedStudent.indexNo} · ${selectedStudent.fullName}`
                      : studentPrefix
                  }
                  onChange={(event) => {
                    setStudentPrefix(event.target.value.toUpperCase());
                    setSelectedStudent(null);
                    setAssignError("");
                  }}
                />
              </div>

              {studentPrefix.trim() && !selectedStudent && (
                <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-800">
                  {searching ? (
                    <p className="p-3 text-center text-xs text-slate-500 dark:text-slate-400">Searching students...</p>
                  ) : searchResults.length ? (
                    searchResults.map((student) => {
                      const isActiveStudent = student.status === "active";
                      return (
                        <button
                          key={student.indexNo}
                          disabled={!isActiveStudent}
                          className="flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-lg p-2 text-left hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-slate-700"
                          onClick={() => {
                            setSelectedStudent(student);
                            setStudentPrefix("");
                            setSearchResults([]);
                          }}
                          type="button"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-primary-100 text-xs font-bold text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                              {getInitials(student.fullName || student.indexNo)}
                            </span>
                            <div className="min-w-0">
                              <strong className="block truncate text-xs text-slate-900 dark:text-slate-100">
                                {student.fullName}{" "}
                                <span className="font-mono font-normal text-slate-500 dark:text-slate-400">
                                  ({student.indexNo})
                                </span>
                              </strong>
                              <small className="block truncate text-xs text-slate-500 dark:text-slate-400">
                                {student.faculty ? `${student.faculty} · ` : ""}
                                {student.universityEmail}
                              </small>
                            </div>
                          </div>
                          {!isActiveStudent && (
                            <span className="shrink-0 rounded bg-amber-50 px-1.5 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                              Not verified
                            </span>
                          )}
                        </button>
                      );
                    })
                  ) : (
                    <p className="p-3 text-center text-xs text-slate-500 dark:text-slate-400">
                      No matching student index numbers
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <span
                className="text-xs font-semibold text-slate-600 dark:text-slate-400"
                id="assignSportsLabel"
              >
                Assign Sport(s)
              </span>
              <Dropdown
                ariaLabelledBy="assignSportsLabel"
                disabled={
                  !selectedStudent ||
                  loadingRegisteredSports ||
                  Boolean(registeredSportsError) ||
                  !hasAssignableSports
                }
                emptyMessage="This student is not registered for any sports"
                formatValue={(selected) =>
                  `${selected.length} sport${selected.length > 1 ? "s" : ""} selected`
                }
                fullWidth
                multiple
                onValuesChange={setSelectedSportIds}
                options={assignableSportOptions}
                placeholder={
                  !selectedStudent
                    ? "Select a student first"
                    : loadingRegisteredSports
                      ? "Loading student's registered sports..."
                      : !registeredSports.length
                        ? "No active sport registrations found"
                        : !hasAssignableSports
                          ? "Already assigned to all registered sports"
                          : "Select one or more registered sports"
                }
                size="md"
                values={selectedSportIds}
              />

              {registeredSportsError && (
                <div
                  role="alert"
                  className="mt-1.5 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                >
                  {registeredSportsError}
                </div>
              )}

              {!registeredSportsError &&
                selectedStudent &&
                !loadingRegisteredSports &&
                registeredSports.length === 0 && (
                  <p className="mt-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs font-medium text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-300">
                    This student is not registered for any sport yet. A student must have an
                    active registration for a sport before being assigned as its Sport Admin.
                  </p>
                )}

              {!registeredSportsError &&
                selectedStudent &&
                !loadingRegisteredSports &&
                registeredSports.length > 0 &&
                !hasAssignableSports && (
                  <p className="mt-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    This student is already assigned as a Sport Admin for all of their registered
                    sports.
                  </p>
                )}

              {selectedSportIds.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedSportIds.map((slug) => (
                    <span
                      key={slug}
                      className="rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-700 dark:bg-primary-950 dark:text-primary-300"
                    >
                      {sportNameBySlug.get(slug) ?? slug}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              <Icon name="shield" size={16} className="shrink-0" />
              <p>
                Only students with an active registration for a sport can be assigned as its Sport
                Admin. They will receive management access only to the assigned sports.
              </p>
            </div>

            {assignError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
              >
                {assignError}
              </div>
            )}
          </div>

          <footer className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <Button
              variant="ghost"
              size="sm"
              onClick={closeAssignModal}
              type="button"
              disabled={assigning}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              disabled={
                assigning ||
                !selectedStudent ||
                loadingRegisteredSports ||
                Boolean(registeredSportsError) ||
                !hasAssignableSports ||
                selectedSportIds.length === 0
              }
              type="submit"
            >
              {assigning ? "Assigning..." : "Confirm Assignment"}
            </Button>
          </footer>
        </form>
      </Modal>

      {/* Revoke Access Dialog Modal */}
      <Modal
        isOpen={Boolean(revokeTarget)}
        onClose={() => {
          if (!revoking) setRevokeTarget(null);
        }}
        size="sm"
        ariaLabelledBy="revoke-title"
      >
        {revokeTarget && (
          <div className="flex flex-col items-center py-2 text-center">
            <span className="mb-3 grid h-12 w-12 place-items-center rounded-full bg-red-50 text-red-600 dark:bg-red-950 dark:text-red-400">
              <Icon name="trash" size={22} />
            </span>
            <h2 id="revoke-title" className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Revoke administrator access?
            </h2>

            {revokeTarget.sports.length > 1 && (
              <div className="my-3 flex w-full flex-col text-left text-xs">
                <span className="mb-1 font-semibold text-slate-500" id="revokeSportLabel">
                  Sport assignment
                </span>
                <Dropdown
                  ariaLabelledBy="revokeSportLabel"
                  fullWidth
                  onChange={setRevokeSportId}
                  options={revokeTarget.sports.map((s) => ({
                    value: s.sportId,
                    label: s.sportName,
                  }))}
                  size="md"
                  value={revokeSportId}
                />
              </div>
            )}

            <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
              Revoke access for{" "}
              <strong className="text-slate-900 dark:text-slate-100">
                {revokeTarget.adminName}
              </strong>{" "}
              to{" "}
              <strong className="text-slate-900 dark:text-slate-100">
                {sportNameBySlug.get(revokeSportId) ?? revokeSportId}
              </strong>
              ?
            </p>
            <small className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              They will lose access to this sport&apos;s private administration data.
            </small>

            {revokeError && (
              <p className="mt-2 text-xs font-semibold text-red-600 dark:text-red-400">
                {revokeError}
              </p>
            )}

            <div className="mt-6 flex w-full justify-center gap-3">
              <Button
                variant="ghost"
                size="sm"
                disabled={revoking}
                onClick={() => setRevokeTarget(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={revoking}
                onClick={() => void confirmRevoke()}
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

export { AdminAssignmentsManagement };
