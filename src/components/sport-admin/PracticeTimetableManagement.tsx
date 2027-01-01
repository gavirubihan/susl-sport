"use client";

import { useState, useEffect, useCallback, type FormEvent } from "react";
import FloatingField from "../ui/FloatingField";
import Dropdown from "../ui/Dropdown";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import EmptyState from "../ui/EmptyState";
import Icon from "../icons/Icon";
import {
  createPracticeSession,
  deletePracticeSession,
  listPracticeSessions,
  updatePracticeSession,
} from "@/lib/services/timetable";
import {
  SESSION_TYPES,
  type PracticeSessionRecord,
  type SessionType,
} from "@/lib/contracts/events";
import { WEEKDAY_ORDER, type Weekday } from "@/lib/contracts/sports";

export type PracticeTimetableManagementProps = {
  sport: string;
};

type SessionDraft = {
  day: Weekday;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
  location: string;
  notes: string;
};

const EMPTY_DRAFT: SessionDraft = {
  day: "Monday",
  startTime: "16:00",
  endTime: "18:00",
  sessionType: "Training",
  location: "",
  notes: "",
};

function formatTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return time;
  const d = new Date(2000, 0, 1, h, m);
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export default function PracticeTimetableManagement({ sport }: PracticeTimetableManagementProps) {
  const sportId = sport.trim().toLowerCase().replace(/\s+/g, "-");
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [sessions, setSessions] = useState<PracticeSessionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");

  const [sessionModal, setSessionModal] = useState<"add" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SessionDraft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await listPracticeSessions(sportId);
      setSessions(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load practice timetable.");
    } finally {
      setLoading(false);
    }
  }, [sportId]);

  useEffect(() => {
    void loadSessions();
  }, [loadSessions]);

  const openAddSession = () => {
    setDraft(EMPTY_DRAFT);
    setEditingId(null);
    setFormError("");
    setSessionModal("add");
  };

  const openEditSession = (session: PracticeSessionRecord) => {
    setDraft({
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
          day: draft.day,
          startTime: draft.startTime,
          endTime: draft.endTime,
          sessionType: draft.sessionType,
          location: draft.location.trim(),
          notes: draft.notes.trim() || null,
        });
      } else {
        await createPracticeSession(sportId, {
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
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save session.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (sessionId: string) => {
    setErrorMsg("");
    try {
      await deletePracticeSession(sportId, sessionId);
      setSessions((current) => current.filter((item) => item.id !== sessionId));
      if (editingId === sessionId) {
        setSessionModal(null);
        setEditingId(null);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete session.");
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
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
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

        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {loading ? "Loading..." : `${sessions.length} weekly session${sessions.length === 1 ? "" : "s"}`}
        </span>
      </div>

      {loading ? (
        <div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900" />
      ) : view === "calendar" ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
            {WEEKDAY_ORDER.map((day) => {
              const daySessions = sessions.filter((session) => session.day === day);
              return (
                <div
                  key={day}
                  className="flex min-h-[140px] flex-col rounded-xl border border-slate-100 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-800/40"
                >
                  <header className="mb-2 flex items-center justify-between text-xs font-bold">
                    <strong className="text-slate-900 dark:text-slate-100">{day.slice(0, 3)}</strong>
                    {daySessions.length > 0 && (
                      <span className="grid h-4 w-4 place-items-center rounded-full bg-primary-100 text-[10px] text-primary-700 dark:bg-primary-950 dark:text-primary-300">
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
                        <strong className="text-[11px] font-bold text-primary-800 dark:text-primary-300">
                          {formatTime(session.startTime)}
                        </strong>
                        <span className="text-[10px] font-medium text-slate-500 dark:text-slate-300">
                          {session.sessionType}
                        </span>
                        <span className="mt-0.5 flex items-center gap-1 truncate text-[10px] text-slate-500 dark:text-slate-400">
                          <Icon name="location" size={11} className="shrink-0" />
                          <span className="truncate">{session.location}</span>
                        </span>
                      </button>
                    ))}
                    {!daySessions.length && (
                      <span className="my-auto text-center text-[11px] text-slate-400">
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
          {sessions.length ? (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/40">
                  <tr>
                    <th className="px-6 py-3.5">Day</th>
                    <th className="px-6 py-3.5">Time</th>
                    <th className="px-6 py-3.5">Type</th>
                    <th className="px-6 py-3.5">Location</th>
                    <th className="px-6 py-3.5">Notes</th>
                    <th className="px-6 py-3.5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700 dark:divide-slate-800 dark:text-slate-300">
                  {sessions.map((session) => (
                    <tr
                      key={session.id}
                      onClick={() => openEditSession(session)}
                      className="cursor-pointer transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-6 py-3.5 font-bold text-slate-900 dark:text-slate-100">
                        {session.day}
                      </td>
                      <td className="px-6 py-3.5 whitespace-nowrap">
                        {formatTime(session.startTime)} – {formatTime(session.endTime)}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="inline-flex rounded-full bg-primary-50 px-2.5 py-0.5 text-[10px] font-semibold text-primary-700 dark:bg-primary-950/60 dark:text-primary-300">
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
                          className="flex items-center justify-end gap-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            aria-label={`Edit ${session.day} session`}
                            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                            onClick={() => openEditSession(session)}
                            type="button"
                          >
                            <Icon name="pencil" size={15} />
                          </button>
                          <button
                            aria-label={`Delete ${session.day} session`}
                            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                            onClick={() => void handleDelete(session.id)}
                            type="button"
                          >
                            <Icon name="trash" size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              Weekly timetable
            </span>
            <h2 id="session-modal-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {sessionModal === "edit" ? "Edit Session" : "Add Session"}
            </h2>
          </div>
          <button
            aria-label="Close session form"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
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

            <div className="grid grid-cols-2 gap-4">
              <FloatingField
                id="sessionStart"
                label="Start Time"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, startTime: event.target.value }))
                }
                required
                type="time"
                value={draft.startTime}
              />
              <FloatingField
                id="sessionEnd"
                label="End Time"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, endTime: event.target.value }))
                }
                required
                type="time"
                value={draft.endTime}
              />
            </div>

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
                className="text-[11px] font-semibold text-slate-600 dark:text-slate-400"
              >
                Notes (optional)
              </label>
              <textarea
                id="sessionNotes"
                rows={3}
                className="w-full rounded-lg border border-slate-200 p-3 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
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
                onClick={() => void handleDelete(editingId)}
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
    </div>
  );
}

export { PracticeTimetableManagement };
