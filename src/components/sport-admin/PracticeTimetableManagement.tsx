"use client";

import { useState, type FormEvent } from "react";
import FloatingField from "../ui/FloatingField";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import EmptyState from "../ui/EmptyState";
import Icon from "../icons/Icon";
import type { PracticeSession } from "../../types/practice";

export type PracticeTimetableManagementProps = {
  sport: string;
};

export default function PracticeTimetableManagement({ sport }: PracticeTimetableManagementProps) {
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const [view, setView] = useState<"calendar" | "list">("calendar");
  const [sessions, setSessions] = useState<PracticeSession[]>([
    { id: 1, day: "Monday", startTime: "16:00", endTime: "18:00", location: "University Grounds", notes: "Technical and tactical training" },
    { id: 2, day: "Wednesday", startTime: "16:00", endTime: "18:00", location: "University Grounds", notes: "First-team practice" },
    { id: 3, day: "Friday", startTime: "15:30", endTime: "17:30", location: "Training Pitch B", notes: "Match preparation" },
    { id: 4, day: "Saturday", startTime: "07:00", endTime: "09:00", location: "Main Sports Complex", notes: "Fitness and conditioning" },
  ]);

  const emptySession: PracticeSession = {
    id: 0,
    day: "Monday",
    startTime: "",
    endTime: "",
    location: "",
    notes: "",
  };

  const [sessionModal, setSessionModal] = useState<"add" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<PracticeSession>(emptySession);
  const [formError, setFormError] = useState("");

  const openAddSession = () => {
    setDraft(emptySession);
    setEditingId(null);
    setFormError("");
    setSessionModal("add");
  };

  const openEditSession = (session: PracticeSession) => {
    setDraft({ ...session });
    setEditingId(session.id);
    setFormError("");
    setSessionModal("edit");
  };

  const closeSessionModal = () => {
    setSessionModal(null);
    setEditingId(null);
    setFormError("");
  };

  const saveSession = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.startTime || !draft.endTime || !draft.location.trim()) {
      setFormError("Complete the day, time, and location fields");
      return;
    }
    if (draft.endTime <= draft.startTime) {
      setFormError("End time must be later than start time");
      return;
    }
    if (editingId) {
      setSessions((current) =>
        current.map((session) => (session.id === editingId ? { ...draft } : session)),
      );
    } else {
      setSessions((current) => [...current, { ...draft, id: Date.now() }]);
    }
    closeSessionModal();
  };

  const formatTime = (time: string) =>
    new Date(`2000-01-01T${time}`).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
            {sport} administration
          </span>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Practice Timetable
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Plan recurring weekly training sessions for players and students.
          </p>
        </div>
        <Button variant="primary" onClick={openAddSession} size="sm" className="gap-2 self-start sm:self-end">
          <Icon name="plus" size={17} />
          <span>Add Session</span>
        </Button>
      </div>

      {/* Toolbar (View toggle + count) */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4 dark:border-slate-800">
        <div className="flex rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-slate-850">
          <button
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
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
            className={`flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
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
          {sessions.length} weekly sessions
        </span>
      </div>

      {/* Calendar View */}
      {view === "calendar" ? (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-850">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-7">
            {days.map((day) => {
              const daySessions = sessions
                .filter((session) => session.day === day)
                .sort((a, b) => a.startTime.localeCompare(b.startTime));
              return (
                <div
                  key={day}
                  className="flex flex-col rounded-xl border border-slate-100 bg-slate-50/60 p-3 min-h-[140px] dark:border-slate-800 dark:bg-slate-800/40"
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
                        className="flex flex-col rounded-lg border border-primary-200/80 bg-white p-2 text-left shadow-2xs transition-all hover:border-primary-400 cursor-pointer dark:border-slate-700 dark:bg-slate-800"
                        onClick={() => openEditSession(session)}
                        type="button"
                      >
                        <strong className="text-[11px] font-bold text-primary-800 dark:text-primary-300">
                          {formatTime(session.startTime)}
                        </strong>
                        <span className="mt-0.5 flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 truncate">
                          <Icon name="location" size={11} /> {session.location}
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
        /* List View */
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-850">
          {sessions.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[560px]">
                <thead className="border-b border-slate-100 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-800/40">
                  <tr>
                    <th className="px-6 py-3.5">Day</th>
                    <th className="px-6 py-3.5">Start Time</th>
                    <th className="px-6 py-3.5">End Time</th>
                    <th className="px-6 py-3.5">Location</th>
                    <th className="px-6 py-3.5">Notes</th>
                    <th className="px-6 py-3.5 text-right">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
                  {[...sessions]
                    .sort(
                      (a, b) =>
                        days.indexOf(a.day) - days.indexOf(b.day) ||
                        a.startTime.localeCompare(b.startTime),
                    )
                    .map((session) => (
                      <tr
                        key={session.id}
                        onClick={() => openEditSession(session)}
                        className="hover:bg-slate-50/70 cursor-pointer transition-colors dark:hover:bg-slate-800/40"
                      >
                        <td className="px-6 py-3.5 font-bold text-slate-900 dark:text-slate-100">
                          {session.day}
                        </td>
                        <td className="px-6 py-3.5">{formatTime(session.startTime)}</td>
                        <td className="px-6 py-3.5">{formatTime(session.endTime)}</td>
                        <td className="px-6 py-3.5 flex items-center gap-1.5">
                          <Icon name="location" size={14} className="text-slate-400" />
                          <span>{session.location}</span>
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
                              className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
                              onClick={() => openEditSession(session)}
                              type="button"
                            >
                              <Icon name="pencil" size={15} />
                            </button>
                            <button
                              aria-label={`Delete ${session.day} session`}
                              className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40 dark:hover:text-red-400"
                              onClick={() =>
                                setSessions((current) => current.filter((item) => item.id !== session.id))
                              }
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
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={closeSessionModal}
            type="button"
          >
            <Icon name="x" size={19} />
          </button>
        </header>

        <form onSubmit={saveSession} className="py-4">
          <div className="flex flex-col gap-4">
            <div className="relative">
              <label
                htmlFor="sessionDay"
                className="absolute -top-2 left-2.5 z-10 bg-white px-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-900 dark:text-slate-400"
              >
                Day
              </label>
              <select
                id="sessionDay"
                className="h-12 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                onChange={(event) => setDraft((current) => ({ ...current, day: event.target.value }))}
                value={draft.day}
              >
                {days.map((day) => (
                  <option key={day}>{day}</option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FloatingField
                id="sessionStart"
                label="Start Time"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, startTime: event.target.value }))
                }
                type="time"
                value={draft.startTime}
              />
              <FloatingField
                id="sessionEnd"
                label="End Time"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, endTime: event.target.value }))
                }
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
                onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))}
                value={draft.notes}
              />
            </div>

            {formError && (
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">{formError}</span>
            )}
          </div>

          <footer className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            {sessionModal === "edit" ? (
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setSessions((current) => current.filter((session) => session.id !== editingId));
                  closeSessionModal();
                }}
                type="button"
              >
                <Icon name="trash" size={15} /> Delete
              </Button>
            ) : <div />}

            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={closeSessionModal} type="button">
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit">
                {sessionModal === "edit" ? "Save Changes" : "Add Session"}
              </Button>
            </div>
          </footer>
        </form>
      </Modal>
    </div>
  );
}

export { PracticeTimetableManagement };
