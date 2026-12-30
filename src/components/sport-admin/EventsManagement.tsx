"use client";

import { useState, useRef, type FormEvent } from "react";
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
      postImage: "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?auto=format&fit=crop&w=1200&q=80",
      isPosted: true,
      postedAt: "2025-05-10",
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
      postImage: "https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80",
      isPosted: true,
      postedAt: "2025-05-14",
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
      isPosted: false,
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
      postImage: "https://images.unsplash.com/photo-1517466787929-bc90951d0974?auto=format&fit=crop&w=1200&q=80",
      isPosted: true,
      postedAt: "2025-03-15",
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
    postImage: "",
    isPosted: true,
  };

  const [eventModal, setEventModal] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [draft, setDraft] = useState<ManagedEvent>(emptyEvent);
  const [formError, setFormError] = useState("");

  // Dedicated Event Post Modal State
  const [postModalEvent, setPostModalEvent] = useState<ManagedEvent | null>(null);
  const [postDraftImage, setPostDraftImage] = useState<string>("");
  const [postDraftPublished, setPostDraftPublished] = useState<boolean>(true);
  const postFileInput = useRef<HTMLInputElement | null>(null);
  const createModalFileInput = useRef<HTMLInputElement | null>(null);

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

  const togglePostStatus = (eventId: number) => {
    setEvents((current) =>
      current.map((ev) =>
        ev.id === eventId
          ? {
              ...ev,
              isPosted: !ev.isPosted,
              postedAt: !ev.isPosted ? new Date().toISOString().split("T")[0] : ev.postedAt,
            }
          : ev,
      ),
    );
  };

  const openPostModal = (event: ManagedEvent) => {
    setPostModalEvent(event);
    setPostDraftImage(event.postImage || "");
    setPostDraftPublished(event.isPosted ?? true);
  };

  const closePostModal = () => {
    setPostModalEvent(null);
    setPostDraftImage("");
  };

  const savePostSettings = () => {
    if (!postModalEvent) return;
    setEvents((current) =>
      current.map((ev) =>
        ev.id === postModalEvent.id
          ? {
              ...ev,
              postImage: postDraftImage || undefined,
              isPosted: postDraftPublished,
              postedAt: postDraftPublished ? ev.postedAt || new Date().toISOString().split("T")[0] : undefined,
            }
          : ev,
      ),
    );
    closePostModal();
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
      setEvents((current) => [
        ...current,
        {
          ...draft,
          id: Date.now(),
          postedAt: draft.isPosted ? new Date().toISOString().split("T")[0] : undefined,
        },
      ]);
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
            Publish fixtures, activities, event posters, and important updates for students.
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
                  className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-850 transition-all hover:border-slate-300 dark:hover:border-slate-700"
                >
                  {/* Date Badge */}
                  <div className="flex min-w-[64px] flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 p-2.5 text-center dark:border-slate-700 dark:bg-slate-800 shrink-0">
                    <span className="text-[10px] font-bold uppercase text-primary-700 dark:text-primary-400">
                      {date.month}
                    </span>
                    <strong className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                      {date.day}
                    </strong>
                    <small className="text-[10px] text-slate-400">{date.year}</small>
                  </div>

                  {/* Event Post Thumbnail Preview (Clickable) */}
                  {event.postImage ? (
                    <div
                      className="relative h-20 w-32 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 cursor-pointer group dark:border-slate-700 dark:bg-slate-800"
                      onClick={() => openPostModal(event)}
                      title="Click to manage event post flyer"
                    >
                      <img
                        src={event.postImage}
                        alt={`${event.title} flyer`}
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                      <span className="absolute bottom-1 right-1 rounded bg-black/65 px-1.5 py-0.5 text-[9px] font-semibold text-white flex items-center gap-1 backdrop-blur-xs">
                        <Icon name="eye" size={10} /> Flyer
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openPostModal(event)}
                      className="hidden sm:flex h-20 w-28 shrink-0 flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-400 hover:border-primary-400 hover:text-primary-700 transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-800/50 dark:hover:border-primary-500 dark:hover:text-primary-300"
                      title="Upload event poster image"
                    >
                      <Icon name="upload" size={16} />
                      <span className="text-[10px] font-semibold">Add Flyer</span>
                    </button>
                  )}

                  {/* Event Details */}
                  <div className="flex flex-1 flex-col gap-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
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

                      {/* Event Post Publish Status Badge */}
                      {event.isPosted ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                          Posted to Public
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                          Draft (Unposted)
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      {event.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed line-clamp-2">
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

                  {/* Actions Column */}
                  <div className="flex flex-wrap items-center gap-2 sm:self-center shrink-0">
                    {/* Event Post Option Button */}
                    <button
                      type="button"
                      onClick={() => openPostModal(event)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-primary-400 hover:bg-white hover:text-primary-700 transition-colors cursor-pointer dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-primary-600 dark:hover:text-primary-300 shadow-xs"
                      title="Manage event post image & public display"
                    >
                      <Icon name="upload" size={14} />
                      <span>{event.postImage ? "Event Post" : "Add Post"}</span>
                    </button>

                    {/* Quick Post/Unpost Action */}
                    <button
                      type="button"
                      onClick={() => togglePostStatus(event.id)}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer shadow-xs ${
                        event.isPosted
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-900"
                          : "border border-dashed border-slate-300 bg-white text-slate-600 hover:border-primary-400 hover:text-primary-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                      title={event.isPosted ? "Click to unpost (hide from students)" : "Click to post to student portal"}
                    >
                      <Icon name={event.isPosted ? "check" : "arrow"} size={13} />
                      <span>{event.isPosted ? "Posted" : "Post"}</span>
                    </button>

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

      {/* Dedicated Event Post Modal */}
      <Modal
        isOpen={Boolean(postModalEvent)}
        onClose={closePostModal}
        size="md"
        ariaLabelledBy="post-modal-title"
      >
        {postModalEvent && (
          <div>
            <header className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                  Event Post &amp; Flyer
                </span>
                <h2 id="post-modal-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {postModalEvent.title}
                </h2>
              </div>
              <button
                aria-label="Close post editor"
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
                onClick={closePostModal}
                type="button"
              >
                <Icon name="x" size={19} />
              </button>
            </header>

            <div className="py-5 flex flex-col gap-5">
              {/* Flyer Preview / Upload Area */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                  Event Poster / Flyer Graphic
                </label>

                {postDraftImage ? (
                  <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800 max-h-72 flex items-center justify-center">
                    <img
                      src={postDraftImage}
                      alt="Event Post Preview"
                      className="w-full max-h-72 object-cover rounded-xl"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent flex items-end justify-between p-4">
                      <span className="text-xs font-semibold text-white">Current Flyer</span>
                      <div className="flex gap-2">
                        <Button
                          variant="light"
                          size="sm"
                          onClick={() => postFileInput.current?.click()}
                          type="button"
                          className="text-xs"
                        >
                          Change Flyer
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setPostDraftImage("")}
                          type="button"
                          className="text-xs"
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => postFileInput.current?.click()}
                    className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-8 text-center cursor-pointer hover:border-primary-400 hover:bg-primary-50/20 transition-all dark:border-slate-700 dark:bg-slate-800/40"
                  >
                    <span className="grid h-12 w-12 place-items-center rounded-full bg-primary-50 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                      <Icon name="upload" size={24} />
                    </span>
                    <div>
                      <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                        Upload Event Post Flyer
                      </strong>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        PNG, JPG, or WebP. Recommended 1200 × 675px (16:9) or portrait flyer.
                      </p>
                    </div>
                    <Button variant="ghost" size="sm" type="button" className="mt-1 pointer-events-none">
                      Choose Image
                    </Button>
                  </div>
                )}

                <input
                  type="file"
                  ref={postFileInput}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setPostDraftImage(URL.createObjectURL(file));
                  }}
                />
              </div>

              {/* Publication Status Toggle */}
              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <div>
                  <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                    Publish Event Post to Students
                  </strong>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {postDraftPublished
                      ? "Visible to students on the public sports calendar and home page."
                      : "Hidden from students (draft mode for sport administrators only)."}
                  </p>
                </div>

                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={postDraftPublished}
                    onChange={(e) => setPostDraftPublished(e.target.checked)}
                    className="sr-only"
                  />
                  <div
                    className={`relative h-6 w-11 rounded-full transition-colors ${
                      postDraftPublished
                        ? "bg-primary-700 dark:bg-primary-600"
                        : "bg-slate-300 dark:bg-slate-700"
                    }`}
                  >
                    <div
                      className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                        postDraftPublished ? "translate-x-5" : "translate-x-0.5"
                      }`}
                    />
                  </div>
                  <strong className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    {postDraftPublished ? "Posted" : "Draft"}
                  </strong>
                </label>
              </div>

              {/* Summary Card for Verification */}
              <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-800/30 dark:text-slate-300 flex flex-col gap-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Event Post Details
                </span>
                <div className="flex justify-between">
                  <span className="text-slate-500">Scheduled:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {postModalEvent.date} at {postModalEvent.time}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Location:</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {postModalEvent.location}
                  </span>
                </div>
              </div>
            </div>

            <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <Button variant="ghost" size="sm" onClick={closePostModal} type="button">
                Cancel
              </Button>
              <Button variant="primary" size="sm" onClick={savePostSettings} type="button">
                Save Post Changes
              </Button>
            </footer>
          </div>
        )}
      </Modal>

      {/* Create / Edit Event Modal */}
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
                rows={3}
                className="w-full rounded-lg border border-slate-200 p-3 text-xs text-slate-900 focus:border-primary-700 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                placeholder="Describe the event or announcement"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, description: event.target.value }))
                }
                value={draft.description}
              />
            </div>

            {/* Event Post Flyer Upload within Event Modal */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-200 flex items-center justify-center dark:border-slate-700 dark:bg-slate-700">
                  {draft.postImage ? (
                    <img src={draft.postImage} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <Icon name="upload" size={20} className="text-slate-400" />
                  )}
                </div>
                <div>
                  <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                    Event Post Flyer
                  </strong>
                  <p className="text-[10px] text-slate-400">Attach a promotional post or match flyer</p>
                </div>
              </div>

              <input
                type="file"
                ref={createModalFileInput}
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) setDraft((cur) => ({ ...cur, postImage: URL.createObjectURL(file) }));
                }}
              />
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  className="text-xs"
                  onClick={() => createModalFileInput.current?.click()}
                >
                  {draft.postImage ? "Change" : "Add Flyer"}
                </Button>
                {draft.postImage && (
                  <Button
                    variant="danger"
                    size="sm"
                    type="button"
                    className="text-xs"
                    onClick={() => setDraft((cur) => ({ ...cur, postImage: undefined }))}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>

            {/* Publish Checkbox */}
            <label className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-850 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.isPosted ?? true}
                onChange={(e) => setDraft((cur) => ({ ...cur, isPosted: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-primary-700 focus:ring-primary-700"
              />
              <div>
                <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                  Post to Student Portal Immediately
                </strong>
                <p className="text-[10px] text-slate-400">Make this event post visible on public sports schedules.</p>
              </div>
            </label>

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
