"use client";

import { useState, useEffect, useCallback, type FormEvent } from "react";
import FloatingField from "../ui/FloatingField";
import TimePickerField from "../ui/TimePickerField";
import Dropdown from "../ui/Dropdown";
import Button from "../ui/Button";
import IconButton from "../ui/IconButton";
import Modal from "../ui/Modal";
import ConfirmDialog from "../ui/ConfirmDialog";
import EmptyState from "../ui/EmptyState";
import {
  ResponsiveTableSkeleton,
  TimetableCalendarSkeleton,
} from "../ui/Skeleton";
import { useToast } from "../ui/ToastProvider";
import { useAdminReady } from "../layout/AdminAuthContext";
import Icon from "../icons/Icon";
import {
  createPracticeSession,
  deletePracticeSession,
  listPracticeSessions,
  updatePracticeSession,
} from "@/lib/services/timetable";
import { listRosters } from "@/lib/services/roster";
import type { RosterRecord } from "@/lib/contracts/roster";
import {
  SESSION_TYPES,
  type PracticeSessionRecord,
  type SessionType,
} from "@/lib/contracts/events";
import { WEEKDAY_ORDER, type Weekday } from "@/lib/contracts/sports";
import { formatTime12h } from "@/lib/utils/dateInput";

export type PracticeTimetableManagementProps = {
  sport: string;
};

type SessionDraft = {
  rosterId: string;
  day: Weekday;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
  location: string;
  notes: string;
};

const EMPTY_DRAFT: SessionDraft = {
  rosterId: "",
  day: "Monday",
  startTime: "16:00",
  endTime: "18:00",
  sessionType: "Training",
  location: "",
  notes: "",
};

function formatTime(time: string): string {
  return formatTime12h(time) || time;
}

export default function PracticeTimetableManagement({ sport }: PracticeTimetableManagementProps) {
  const adminReady = useAdminReady();
  const sportId = sport.trim().toLowerCase().replace(/\s+/g, "-");
  const toast = useToast();
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [sessions, setSessions] = useState<PracticeSessionRecord[]>([]);
  const [rosters, setRosters] = useState<RosterRecord[]>([]);
  const [rosterFilter, setRosterFilter] = useState<string>("all");
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [pendingDelete, setPendingDelete] = useState<PracticeSessionRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [sessionModal, setSessionModal] = useState<"add" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SessionDraft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const [data, rosterList] = await Promise.all([
        listPracticeSessions(sportId),
        listRosters(sportId).catch(() => [] as RosterRecord[]),
      ]);
      setSessions(data);
      setRosters(rosterList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load practice timetable.");
    } finally {
      setLoading(false);
    }
  }, [sportId]);

  const rosterNameById = new Map(rosters.map((r) => [r.id, r.name]));
  const visibleSessions =
    rosterFilter === "all"
      ? sessions
      : rosterFilter === "shared"
        ? sessions.filter((s) => !s.rosterId)
        : sessions.filter((s) => s.rosterId === rosterFilter);

  useEffect(() => {
    if (!adminReady) return;
    void loadSessions();
  }, [adminReady, loadSessions]);

  const openAddSession = () => {
    setDraft({
      ...EMPTY_DRAFT,
      rosterId: rosterFilter !== "all" && rosterFilter !== "shared" ? rosterFilter : "",
    });
    setEditingId(null);
    setFormError("");
    setSessionModal("add");
  };

  const openEditSession = (session: PracticeSessionRecord) => {
    setDraft({
      rosterId: session.rosterId ?? "",
      day: (WEEKDAY_ORDER.includes(session.day as Weekday) ? session.day : "Monday") as Weekday,
      startTime: session.startTime,
      endTime: session.endTime,
      sessionType: session.sessionType,
      location: session.location,
      notes: session.notes ?? "",
    });
    setEditingId(session.id);
    setFormError("");
    setSessionModal("edit");
  };

  const closeSessionModal = () => {
    if (saving) return;
    setSessionModal(null);
    setEditingId(null);
    setFormError("");
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setFormError("");
    if (!draft.startTime || !draft.endTime || !draft.location.trim()) {
      setFormError("Complete the day, time, and location fields.");
      return;
    }
    if (draft.endTime <= draft.startTime) {
      setFormError("End time must be later than start time.");
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await updatePracticeSession(sportId, editingId, {
          rosterId: draft.rosterId || null,
          day: draft.day,
          startTime: draft.startTime,
          endTime: draft.endTime,
          sessionType: draft.sessionType,
          location: draft.location.trim(),
          notes: draft.notes.trim() || null,
        });
      } else {
        await createPracticeSession(sportId, {
          rosterId: draft.rosterId || null,
          day: draft.day,
          startTime: draft.startTime,
          endTime: draft.endTime,
          sessionType: draft.sessionType,
          location: draft.location.trim(),
          notes: draft.notes.trim() || null,
        });
      }
      await loadSessions();
      setSessionModal(null);
      setEditingId(null);
      toast.success(editingId ? "Practice session updated." : "Practice session added.");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save session.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setErrorMsg("");
    try {
      await deletePracticeSession(sportId, pendingDelete.id);
      setSessions((current) => current.filter((item) => item.id !== pendingDelete.id));
      if (editingId === pendingDelete.id) {
        setSessionModal(null);
        setEditingId(null);
      }
      toast.success(`${pendingDelete.day} session deleted.`);
      setPendingDelete(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete session.");
      toast.error(err instanceof Error ? err.message : "Failed to delete session.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Practice Timetable
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Plan recurring weekly training sessions for players and students.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={openAddSession}
          size="sm"
          className="gap-2 self-start sm:self-end"
        >
          <Icon name="plus" size={17} />
          <span>Add Session</span>
        </Button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          <span>{errorMsg}</span>
          <Button variant="ghost" size="sm" onClick={() => void loadSessions()}>
            Retry
          </Button>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-900">
            <button
              className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                view === "calendar"
                  ? "bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
              onClick={() => setView("calendar")}
              type="button"
            >
              <Icon name="calendar" size={15} />
              <span>Calendar</span>
            </button>
            <button
              className={`flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                view === "list"
                  ? "bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
              }`}
              onClick={() => setView("list")}
              type="button"
            >
              <Icon name="menu" size={15} />
              <span>List</span>
            </button>
          </div>

          {rosters.length > 0 && (
            <Dropdown
              ariaLabel="Filter timetable by squad"
              containerClassName="w-44"
              fullWidth
              onChange={setRosterFilter}
              options={[
                { value: "all", label: "All Squads" },
                { value: "shared", label: "Shared (All)" },
                ...rosters.map((r) => ({ value: r.id, label: r.name })),
              ]}
              size="sm"
              value={rosterFilter}
            />
          )}
        </div>

        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {loading
            ? "Loading..."
            : `${visibleSessions.length} weekly session${visibleSessions.length === 1 ? "" : "s"}`}
        </span>
      </div>

      {loading ? (
        view === "calendar" ? (
          <TimetableCalendarSkeleton />
        ) : (
          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <ResponsiveTableSkeleton
              rows={5}
              headers={[
                "Day",
                "Time",
                "Type",
                "Location",
                "Notes",
                { label: "Actions", align: "right" },
              ]}
            />
          </section>
        )
      ) : view === "calendar" ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
            {WEEKDAY_ORDER.map((day) => {
              const daySessions = visibleSessions.filter((session) => session.day === day);
              return (
                <div
                  key={day}
                  className="flex min-h-[140px] flex-col rounded-xl border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <header className="mb-2 flex items-center justify-between text-xs font-bold">
                    <strong className="text-slate-900 dark:text-slate-100">{day.slice(0, 3)}</strong>
                    {daySessions.length > 0 && (
                      <span className="grid h-4 w-4 place-items-center rounded-full bg-primary-100 text-xs text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                        {daySessions.length}
                      </span>
                    )}
                  </header>

                  <div className="flex flex-1 flex-col gap-2">
                    {daySessions.map((session) => (
                      <button
                        key={session.id}
                        className="flex cursor-pointer flex-col rounded-lg border border-primary-200/80 bg-white p-2 text-left shadow-2xs transition-all hover:border-primary-400 dark:border-slate-700 dark:bg-slate-800"
                        onClick={() => openEditSession(session)}
                        type="button"
                      >
                        <strong className="text-xs font-bold text-primary-800 dark:text-primary-300">
                          {formatTime(session.startTime)}
                        </strong>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-300">
                          {session.sessionType}
                        </span>
                        {session.rosterId && (
                          <span className="mt-0.5 inline-flex self-start rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
                            {rosterNameById.get(session.rosterId) ?? session.rosterId}
                          </span>
                        )}
                        <span className="mt-0.5 flex items-center gap-1 truncate text-xs text-slate-500 dark:text-slate-400">
                          <Icon name="location" size={11} className="shrink-0" />
                          <span className="truncate">{session.location}</span>
                        </span>
                      </button>
                    ))}
                    {!daySessions.length && (
                      <span className="my-auto text-center text-xs text-slate-500 dark:text-slate-400">
                        No session
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          {visibleSessions.length ? (
            <>
              {/* Mobile card list */}
              <ul className="divide-y divide-slate-100 md:hidden dark:divide-slate-800">
                {visibleSessions.map((session) => (
                  <li key={session.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong className="text-sm font-bold text-slate-900 dark:text-slate-100">
                            {session.day}
                          </strong>
                          <span className="inline-flex rounded-full bg-primary-50 px-2 py-0.5 text-xs font-semibold text-primary-700 dark:bg-primary-950/60 dark:text-primary-300">
                            {session.sessionType}
                          </span>
                          {session.rosterId && (
                            <span className="inline-flex rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {rosterNameById.get(session.rosterId) ?? session.rosterId}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-sm font-medium text-slate-700 dark:text-slate-300">
                          {formatTime(session.startTime)} – {formatTime(session.endTime)}
                        </p>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <Icon name="location" size={14} className="shrink-0" />
                          <span className="truncate">{session.location}</span>
                        </p>
                        {session.notes && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                            {session.notes}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <IconButton
                          label={`Edit ${session.day} session`}
                          onClick={() => openEditSession(session)}
                        >
                          <Icon name="pencil" size={16} />
                        </IconButton>
                        <IconButton
                          label={`Delete ${session.day} session`}
                          onClick={() => setPendingDelete(session)}
                          variant="danger"
                        >
                          <Icon name="trash" size={16} />
                        </IconButton>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="border-b border-slate-100 bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                    <tr>
                      <th className="px-6 py-3.5">Day</th>
                      <th className="px-6 py-3.5">Time</th>
                      <th className="px-6 py-3.5">Squad</th>
                      <th className="px-6 py-3.5">Type</th>
                      <th className="px-6 py-3.5">Location</th>
                      <th className="px-6 py-3.5">Notes</th>
                      <th className="px-6 py-3.5 text-right">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
                    {visibleSessions.map((session) => (
                      <tr
                        key={session.id}
                        onClick={() => openEditSession(session)}
                        className="cursor-pointer transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-6 py-3.5 font-bold text-slate-900 dark:text-slate-100">
                          {session.day}
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5">
                          {formatTime(session.startTime)} – {formatTime(session.endTime)}
                        </td>
                        <td className="px-6 py-3.5">
                          {session.rosterId ? (
                            <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                              {rosterNameById.get(session.rosterId) ?? session.rosterId}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              All Squads
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-3.5">
                          <span className="inline-flex rounded-full bg-primary-50 px-2.5 py-0.5 text-xs font-semibold text-primary-700 dark:bg-primary-950/60 dark:text-primary-300">
                            {session.sessionType}
                          </span>
                        </td>
                        <td className="px-6 py-3.5">
                          <span className="flex items-center gap-1.5">
                            <Icon name="location" size={14} className="shrink-0 text-slate-400" />
                            <span>{session.location}</span>
                          </span>
                        </td>
                        <td className="px-6 py-3.5 text-slate-500 dark:text-slate-400">
                          {session.notes || "—"}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                          <div
                            className="flex items-center justify-end gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <IconButton
                              label={`Edit ${session.day} session`}
                              onClick={() => openEditSession(session)}
                            >
                              <Icon name="pencil" size={15} />
                            </IconButton>
                            <IconButton
                              label={`Delete ${session.day} session`}
                              onClick={() => setPendingDelete(session)}
                              variant="danger"
                            >
                              <Icon name="trash" size={15} />
                            </IconButton>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <EmptyState
              icon="calendar"
              title="No practice sessions yet"
              description="Add the first weekly training session for this sport."
              action={
                <Button variant="primary" onClick={openAddSession} size="sm">
                  Add Session
                </Button>
              }
            />
          )}
        </section>
      )}

      {/* Session Modal */}
      <Modal
        isOpen={Boolean(sessionModal)}
        onClose={closeSessionModal}
        size="md"
        ariaLabelledBy="session-modal-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              Weekly timetable
            </span>
            <h2 id="session-modal-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {sessionModal === "edit" ? "Edit Session" : "Add Session"}
            </h2>
          </div>
          <button
            aria-label="Close session form"
            className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={closeSessionModal}
            type="button"
          >
            <Icon name="x" size={19} />
          </button>
        </header>

        <form onSubmit={handleSave} className="py-4">
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Dropdown
                fullWidth
                id="sessionDay"
                label="Day"
                onChange={(value) => setDraft((current) => ({ ...current, day: value as Weekday }))}
                options={WEEKDAY_ORDER.map((day) => ({ value: day, label: day }))}
                size="lg"
                value={draft.day}
              />
              <Dropdown
                fullWidth
                id="sessionType"
                label="Session Type"
                onChange={(value) =>
                  setDraft((current) => ({ ...current, sessionType: value as SessionType }))
                }
                options={SESSION_TYPES.map((t) => ({ value: t, label: t }))}
                size="lg"
                value={draft.sessionType}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <TimePickerField
                id="sessionStart"
                label="Start Time"
                onChange={(value) =>
                  setDraft((current) => ({ ...current, startTime: value }))
                }
                required
                value={draft.startTime}
              />
              <TimePickerField
                id="sessionEnd"
                label="End Time"
                onChange={(value) =>
                  setDraft((current) => ({ ...current, endTime: value }))
                }
                required
                value={draft.endTime}
              />
            </div>

            {rosters.length > 0 && (
              <Dropdown
                fullWidth
                id="sessionRoster"
                label="Applies To (Squad)"
                onChange={(value) =>
                  setDraft((current) => ({ ...current, rosterId: value }))
                }
                options={[
                  { value: "", label: "All Squads" },
                  ...rosters.map((r) => ({ value: r.id, label: r.name })),
                ]}
                size="lg"
                value={draft.rosterId}
              />
            )}

            <FloatingField
              id="sessionLocation"
              label="Location"
              onChange={(event) =>
                setDraft((current) => ({ ...current, location: event.target.value }))
              }
              placeholder="e.g. University Grounds"
              required
              type="text"
              value={draft.location}
            />

            <div className="flex flex-col gap-1">
              <label
                htmlFor="sessionNotes"
                className="text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Notes (optional)
              </label>
              <textarea
                id="sessionNotes"
                rows={3}
                className="w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/12 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-200 dark:focus:ring-slate-200/15"
                placeholder="Add instructions or session details"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, notes: event.target.value }))
                }
                value={draft.notes}
              />
            </div>

            {formError && (
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                {formError}
              </span>
            )}
          </div>

          <footer className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            {sessionModal === "edit" && editingId ? (
              <Button
                variant="danger"
                size="sm"
                disabled={saving}
                onClick={() => {
                  const target = sessions.find((item) => item.id === editingId) ?? null;
                  if (target) setPendingDelete(target);
                }}
                type="button"
              >
                <Icon name="trash" size={15} /> Delete
              </Button>
            ) : (
              <div />
            )}

            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={closeSessionModal}
                type="button"
                disabled={saving}
              >
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit" disabled={saving}>
                {saving
                  ? "Saving..."
                  : sessionModal === "edit"
                  ? "Save Changes"
                  : "Add Session"}
              </Button>
            </div>
          </footer>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title="Delete this session?"
        description={
          pendingDelete
            ? `The ${pendingDelete.day} (${formatTime(pendingDelete.startTime)} – ${formatTime(pendingDelete.endTime)}) practice session will be permanently removed.`
            : ""
        }
        confirmLabel="Delete session"
        loading={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}

export { PracticeTimetableManagement };
