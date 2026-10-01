"use client";

import { useState, type FormEvent } from "react";
import FloatingField from "../ui/FloatingField";
import Button from "../ui/Button";
import Modal from "../ui/Modal";
import StatusPill from "../ui/StatusPill";
import EmptyState from "../ui/EmptyState";
import Icon from "../icons/Icon";
import type { ManagedEvent } from "../../types/event";

export type EventsManagementProps = {
  sport: string;
};

export default function EventsManagement({ sport }: EventsManagementProps) {
  const [activeTab, setActiveTab] = useState<"Upcoming" | "Past">("Upcoming");
  const [events, setEvents] = useState<ManagedEvent[]>([
    {
      id: 1,
      title: "Inter-Faculty Football Final",
      type: "Match",
      date: "2025-05-18",
      time: "16:00",
      location: "University Grounds",
      description: "The season's top two faculty teams meet in the championship final.",
      status: "Scheduled",
    },
    {
      id: 2,
      title: "Friendly vs. University of Peradeniya",
      type: "Match",
      date: "2025-06-08",
      time: "15:30",
      location: "Main Sports Complex",
      description: "A pre-tournament friendly match for the university first team.",
      status: "Scheduled",
    },
    {
      id: 3,
      title: "Training venue update",
      type: "Announcement",
      date: "2025-05-24",
      time: "09:00",
      location: "Training Pitch B",
      description: "Saturday's training session has moved to Training Pitch B.",
      status: "Cancelled",
    },
    {
      id: 4,
      title: "Freshers' Football Tournament",
      type: "Match",
      date: "2025-03-22",
      time: "08:00",
      location: "University Grounds",
      description: "An introductory tournament welcoming new students to campus football.",
      status: "Completed",
    },
  ]);

  const emptyEvent: ManagedEvent = {
    id: 0,
    title: "",
    type: "Match",
    date: "",
    time: "",
    location: "",
    description: "",
    status: "Scheduled",
  };

  const [eventModal, setEventModal] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<ManagedEvent>(emptyEvent);
  const [formError, setFormError] = useState("");

  const visibleEvents = events.filter((event) =>
    activeTab === "Upcoming" ? event.status !== "Completed" : event.status === "Completed",
  );

  const openCreateEvent = () => {
    setDraft(emptyEvent);
    setEditingId(null);
    setFormError("");
    setEventModal("create");
  };

  const openEditEvent = (event: ManagedEvent) => {
    setDraft({ ...event });
    setEditingId(event.id);
    setFormError("");
    setEventModal("edit");
  };

  const closeEventModal = () => {
    setEventModal(null);
    setEditingId(null);
    setFormError("");
  };

  const saveEvent = (formEvent: FormEvent) => {
    formEvent.preventDefault();
    if (
      !draft.title.trim() ||
      !draft.date ||
      !draft.time ||
      !draft.location.trim() ||
      !draft.description.trim()
    ) {
      setFormError("Complete all required event fields");
      return;
    }
    if (editingId) {
      setEvents((current) =>
        current.map((event) => (event.id === editingId ? { ...draft } : event)),
      );
    } else {
      setEvents((current) => [...current, { ...draft, id: Date.now() }]);
    }
    closeEventModal();
  };

  const eventDateParts = (date: string) => {
    const parsed = new Date(`${date}T00:00:00`);
    return {
      day: parsed.toLocaleDateString("en-US", { day: "2-digit" }),
      month: parsed.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
      year: parsed.getFullYear(),
    };
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
            {sport} administration
          </span>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
            Events &amp; Announcements
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Publish fixtures, activities, and important updates for students.
          </p>
        </div>
        <Button variant="primary" onClick={openCreateEvent} size="sm" className="gap-2 self-start sm:self-end">
          <Icon name="plus" size={17} />
          <span>Create Event</span>
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 dark:border-slate-800" role="tablist">
        {(["Upcoming", "Past"] as const).map((tab) => (
          <button
            key={tab}
            role="tab"
            aria-selected={activeTab === tab}
            onClick={() => setActiveTab(tab)}
            className={`flex items-center gap-2 border-b-2 px-5 py-3 text-xs font-semibold transition-colors cursor-pointer ${
              activeTab === tab
                ? "border-primary-700 text-primary-700 dark:border-primary-400 dark:text-primary-400"
                : "border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400"
            }`}
            type="button"
          >
            <span>{tab}</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {
                events.filter((event) =>
                  tab === "Upcoming" ? event.status !== "Completed" : event.status === "Completed",
                ).length
              }
            </span>
          </button>
        ))}
      </div>

      {/* Events List */}
      {visibleEvents.length ? (
        <div className="flex flex-col gap-4">
          {visibleEvents
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((event) => {
              const date = eventDateParts(event.date);
              return (
                <article
                  key={event.id}
                  className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-850"
                >
                  <div className="flex min-w-[64px] flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 p-2.5 text-center dark:border-slate-700 dark:bg-slate-800">
                    <span className="text-[10px] font-bold uppercase text-primary-700 dark:text-primary-400">
                      {date.month}
                    </span>
                    <strong className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                      {date.day}
                    </strong>
                    <small className="text-[10px] text-slate-400">{date.year}</small>
                  </div>

                  <div className="flex flex-1 flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {event.type}
                      </span>
                      <StatusPill
                        tone={
                          event.status === "Scheduled"
                            ? "primary"
                            : event.status === "Completed"
                            ? "neutral"
                            : "danger"
                        }
                        size="sm"
                      >
                        {event.status}
                      </StatusPill>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                      {event.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {event.description}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <Icon name="calendar" size={13} />
                        {new Date(`2000-01-01T${event.time}`).toLocaleTimeString("en-US", {
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </span>
                      <span className="flex items-center gap-1">
                        <Icon name="location" size={13} />
                        {event.location}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:self-center">
                    <button
                      aria-label={`Edit ${event.title}`}
                      className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      onClick={() => openEditEvent(event)}
                      type="button"
                    >
                      <Icon name="pencil" size={16} />
                    </button>
                    <button
                      aria-label={`Delete ${event.title}`}
                      className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600 cursor-pointer dark:hover:bg-red-950/40 dark:hover:text-red-400"
                      onClick={() => setEvents((current) => current.filter((item) => item.id !== event.id))}
                      type="button"
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  </div>
                </article>
              );
            })}
        </div>
      ) : (
        <EmptyState
          icon="calendar"
          title={`No ${activeTab.toLowerCase()} events`}
          description={
            activeTab === "Upcoming"
              ? "Create an event or announcement for students."
              : "Completed events will appear here."
          }
          action={
            activeTab === "Upcoming" ? (
              <Button variant="primary" onClick={openCreateEvent} size="sm">
                Create Event
              </Button>
            ) : undefined
          }
        />
      )}

      {/* Event Modal */}
      <Modal
        isOpen={Boolean(eventModal)}
        onClose={closeEventModal}
        size="md"
        ariaLabelledBy="event-modal-title"
      >
        <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              Public calendar
            </span>
            <h2 id="event-modal-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {eventModal === "edit" ? "Edit Event" : "Create Event"}
            </h2>
          </div>
          <button
            aria-label="Close event editor"
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={closeEventModal}
            type="button"
          >
            <Icon name="x" size={19} />
          </button>
        </header>

        <form onSubmit={saveEvent} className="py-4">
          <div className="flex flex-col gap-4">
            <FloatingField
              autoFocus
              id="managedEventTitle"
              label="Title"
              onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
              type="text"
              value={draft.title}
            />

            <div className="grid grid-cols-2 gap-4">
              <div className="relative">
                <label
                  htmlFor="eventType"
                  className="absolute -top-2 left-2.5 z-10 bg-white px-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-900 dark:text-slate-400"
                >
                  Type
                </label>
                <select
                  id="eventType"
                  className="h-12 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      type: event.target.value as ManagedEvent["type"],
                    }))
                  }
                  value={draft.type}
                >
                  <option>Match</option>
                  <option>Announcement</option>
                </select>
              </div>

              <div className="relative">
                <label
                  htmlFor="eventStatus"
                  className="absolute -top-2 left-2.5 z-10 bg-white px-1 text-[10px] font-semibold text-slate-500 dark:bg-slate-900 dark:text-slate-400"
                >
                  Status
                </label>
                <select
                  id="eventStatus"
                  className="h-12 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      status: event.target.value as ManagedEvent["status"],
                    }))
                  }
                  value={draft.status}
                >
                  <option>Scheduled</option>
                  <option>Cancelled</option>
                  <option>Completed</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <FloatingField
                id="managedEventDate"
                label="Date"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, date: event.target.value }))
                }
                type="date"
                value={draft.date}
              />
              <FloatingField
                id="managedEventTime"
                label="Time"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, time: event.target.value }))
                }
                type="time"
                value={draft.time}
              />
            </div>

            <FloatingField
              id="managedEventLocation"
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
                htmlFor="eventDesc"
                className="text-[11px] font-semibold text-slate-600 dark:text-slate-400"
              >
                Description
              </label>
              <textarea
                id="eventDesc"
                rows={4}
                className="w-full rounded-lg border border-slate-200 p-3 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                placeholder="Describe the event or announcement"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, description: event.target.value }))
                }
                value={draft.description}
              />
            </div>

            {formError && (
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">{formError}</span>
            )}
          </div>

          <footer className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            {eventModal === "edit" ? (
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setEvents((current) => current.filter((event) => event.id !== editingId));
                  closeEventModal();
                }}
                type="button"
              >
                <Icon name="trash" size={15} /> Delete
              </Button>
            ) : <div />}

            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={closeEventModal} type="button">
                Cancel
              </Button>
              <Button variant="primary" size="sm" type="submit">
                {eventModal === "edit" ? "Save Changes" : "Create Event"}
              </Button>
            </div>
          </footer>
        </form>
      </Modal>
    </div>
  );
}

export { EventsManagement };
