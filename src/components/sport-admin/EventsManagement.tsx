"use client";

import { useState, useEffect, useRef, useCallback, type FormEvent, type ChangeEvent } from "react";
import FloatingField from "../ui/FloatingField";
import DatePickerField from "../ui/DatePickerField";
import TimePickerField from "../ui/TimePickerField";
import Dropdown from "../ui/Dropdown";
import Button from "../ui/Button";
import IconButton from "../ui/IconButton";
import Modal from "../ui/Modal";
import ConfirmDialog from "../ui/ConfirmDialog";
import { Tabs } from "../ui/Tabs";
import AppImage from "../ui/AppImage";
import StatusPill from "../ui/StatusPill";
import EmptyState from "../ui/EmptyState";
import { EventsListSkeleton } from "../ui/Skeleton";
import { useToast } from "../ui/ToastProvider";
import { useAdminReady } from "../layout/AdminAuthContext";
import Icon from "../icons/Icon";
import {
  createSportEvent,
  deleteSportEvent,
  listSportEvents,
  updateSportEvent,
} from "@/lib/services/events";
import { uploadImage } from "@/lib/services/cloudinary";
import { formatTime12h, formatTime24h, parseTimeString } from "@/lib/utils/dateInput";
import type { EventStatus, EventType, SportEventRecord } from "@/lib/contracts/events";

export type EventsManagementProps = {
  sport: string;
};

type EventDraft = {
  title: string;
  type: EventType;
  date: string;
  time: string;
  location: string;
  description: string;
  status: EventStatus;
  postImage: string;
  isPosted: boolean;
};

const EMPTY_DRAFT: EventDraft = {
  title: "",
  type: "Match",
  date: "",
  time: "16:00",
  location: "",
  description: "",
  status: "Scheduled",
  postImage: "",
  isPosted: true,
};

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function eventDateParts(iso: string | null): { day: string; month: string; year: string } {
  if (!iso) return { day: "--", month: "TBA", year: "" };
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return { day: "--", month: "TBA", year: "" };
  return {
    day: String(parsed.getDate()).padStart(2, "0"),
    month: parsed.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
    year: String(parsed.getFullYear()),
  };
}

export default function EventsManagement({ sport }: EventsManagementProps) {
  const adminReady = useAdminReady();
  const sportId = sport.trim().toLowerCase().replace(/\s+/g, "-");
  const toast = useToast();
  const [activeTab, setActiveTab] = useState<"Upcoming" | "Past">("Upcoming");
  const [events, setEvents] = useState<SportEventRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [pendingDelete, setPendingDelete] = useState<SportEventRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Create / Edit modal
  const [eventModal, setEventModal] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<EventDraft>(EMPTY_DRAFT);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingCreateFlyer, setUploadingCreateFlyer] = useState(false);
  const createModalFileInput = useRef<HTMLInputElement | null>(null);

  // Event Post modal
  const [postModalEvent, setPostModalEvent] = useState<SportEventRecord | null>(null);
  const [postDraftImage, setPostDraftImage] = useState("");
  const [postDraftPublished, setPostDraftPublished] = useState(true);
  const [uploadingPostFlyer, setUploadingPostFlyer] = useState(false);
  const [savingPost, setSavingPost] = useState(false);
  const [postError, setPostError] = useState("");
  const postFileInput = useRef<HTMLInputElement | null>(null);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const data = await listSportEvents(sportId);
      setEvents(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load events.");
    } finally {
      setLoading(false);
    }
  }, [sportId]);

  useEffect(() => {
    if (!adminReady) return;
    void loadEvents();
  }, [adminReady, loadEvents]);

  const visibleEvents = events.filter((event) =>
    activeTab === "Upcoming" ? event.status !== "Completed" : event.status === "Completed"
  );

  const openCreateEvent = () => {
    setDraft(EMPTY_DRAFT);
    setEditingId(null);
    setFormError("");
    setEventModal("create");
  };

  const openEditEvent = (event: SportEventRecord) => {
    const parsedTime = parseTimeString(event.time);
    setDraft({
      title: event.title,
      type: event.type,
      date: toDateInputValue(event.date),
      time: parsedTime ? formatTime24h(parsedTime.hours, parsedTime.minutes) : event.time,
      location: event.location,
      description: event.description,
      status: event.status,
      postImage: event.postImage ?? "",
      isPosted: event.isPosted,
    });
    setEditingId(event.id);
    setFormError("");
    setEventModal("edit");
  };

  const closeEventModal = () => {
    if (saving || uploadingCreateFlyer) return;
    setEventModal(null);
    setEditingId(null);
    setFormError("");
  };

  const handleUploadCreateFlyer = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingCreateFlyer(true);
    setFormError("");
    try {
      const uploaded = await uploadImage(file, "event-post", sportId);
      setDraft((cur) => ({ ...cur, postImage: uploaded.url }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to upload flyer image.");
    } finally {
      setUploadingCreateFlyer(false);
    }
  };

  const handleUploadPostFlyer = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingPostFlyer(true);
    setPostError("");
    try {
      const uploaded = await uploadImage(file, "event-post", sportId);
      setPostDraftImage(uploaded.url);
    } catch (err) {
      setPostError(err instanceof Error ? err.message : "Failed to upload flyer image.");
    } finally {
      setUploadingPostFlyer(false);
    }
  };

  const handleSaveEvent = async (formEvent: FormEvent) => {
    formEvent.preventDefault();
    setFormError("");
    if (!draft.title.trim() || !draft.date || !draft.time.trim() || !draft.location.trim()) {
      setFormError("Complete title, date, time, and location.");
      return;
    }

    const isoDate = `${draft.date}T00:00:00.000Z`;
    const normalizedTime = formatTime12h(draft.time) || draft.time.trim();
    setSaving(true);
    try {
      if (editingId) {
        await updateSportEvent(sportId, editingId, {
          title: draft.title.trim(),
          type: draft.type,
          date: isoDate,
          time: normalizedTime,
          location: draft.location.trim(),
          description: draft.description.trim(),
          status: draft.status,
          isPosted: draft.isPosted,
          postImage: draft.postImage || null,
        });
      } else {
        await createSportEvent(sportId, {
          title: draft.title.trim(),
          type: draft.type,
          date: isoDate,
          time: normalizedTime,
          location: draft.location.trim(),
          description: draft.description.trim(),
          status: draft.status,
          isPosted: draft.isPosted,
          postImage: draft.postImage || null,
        });
      }
      await loadEvents();
      setEventModal(null);
      setEditingId(null);
      toast.success(editingId ? "Event updated." : "Event created.");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to save event.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDeleteEvent = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setErrorMsg("");
    try {
      await deleteSportEvent(sportId, pendingDelete.id);
      setEvents((current) => current.filter((item) => item.id !== pendingDelete.id));
      if (editingId === pendingDelete.id) {
        setEventModal(null);
        setEditingId(null);
      }
      toast.success(`"${pendingDelete.title}" deleted.`);
      setPendingDelete(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to delete event.");
      toast.error(err instanceof Error ? err.message : "Failed to delete event.");
    } finally {
      setDeleting(false);
    }
  };

  const handleTogglePost = async (event: SportEventRecord) => {
    setErrorMsg("");
    try {
      const updated = await updateSportEvent(sportId, event.id, {
        isPosted: !event.isPosted,
      });
      setEvents((current) => current.map((ev) => (ev.id === event.id ? updated : ev)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update post status.");
    }
  };

  const openPostModal = (event: SportEventRecord) => {
    setPostModalEvent(event);
    setPostDraftImage(event.postImage ?? "");
    setPostDraftPublished(event.isPosted);
    setPostError("");
  };

  const closePostModal = () => {
    if (savingPost || uploadingPostFlyer) return;
    setPostModalEvent(null);
    setPostDraftImage("");
    setPostError("");
  };

  const savePostSettings = async () => {
    if (!postModalEvent) return;
    setSavingPost(true);
    setPostError("");
    try {
      const updated = await updateSportEvent(sportId, postModalEvent.id, {
        postImage: postDraftImage || null,
        isPosted: postDraftPublished,
      });
      setEvents((current) => current.map((ev) => (ev.id === postModalEvent.id ? updated : ev)));
      setPostModalEvent(null);
      setPostDraftImage("");
    } catch (err) {
      setPostError(err instanceof Error ? err.message : "Failed to update event post.");
    } finally {
      setSavingPost(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 pb-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Events &amp; Announcements
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Publish fixtures, activities, event flyers, and updates for students.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={openCreateEvent}
          size="sm"
          className="gap-2 self-start sm:self-end"
        >
          <Icon name="plus" size={17} />
          <span>Create Event</span>
        </Button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs font-semibold text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          <span>{errorMsg}</span>
          <Button variant="ghost" size="sm" onClick={() => void loadEvents()}>
            Retry
          </Button>
        </div>
      )}

      {/* Tabs */}
      <Tabs
        activeId={activeTab}
        ariaLabel="Event schedule filter"
        idPrefix="admin-events"
        items={[
          {
            id: "Upcoming",
            label: "Upcoming",
            badge: events.filter((event) => event.status !== "Completed").length,
          },
          {
            id: "Past",
            label: "Past",
            badge: events.filter((event) => event.status === "Completed").length,
          },
        ]}
        onChange={(id) => setActiveTab(id as "Upcoming" | "Past")}
      />

      {/* Events List */}
      {loading ? (
        <EventsListSkeleton rows={3} />
      ) : visibleEvents.length ? (
        <div className="flex flex-col gap-4">
          {visibleEvents.map((event) => {
            const date = eventDateParts(event.date);
            return (
              <article
                key={event.id}
                className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition-all hover:border-slate-300 sm:flex-row sm:items-center dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
              >
                <div className="flex min-w-[64px] shrink-0 flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-slate-50 p-2.5 text-center dark:border-slate-700 dark:bg-slate-800">
                  <span className="text-xs font-bold uppercase text-primary-700 dark:text-primary-400">
                    {date.month}
                  </span>
                  <strong className="text-xl font-extrabold text-slate-900 dark:text-slate-100">
                    {date.day}
                  </strong>
                  <small className="text-xs text-slate-500 dark:text-slate-400">{date.year}</small>
                </div>

                {event.postImage ? (
                  <button
                    type="button"
                    className="group relative h-20 w-32 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-slate-200 bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:border-slate-700 dark:bg-slate-800"
                    onClick={() => openPostModal(event)}
                    aria-label={`Manage flyer for ${event.title}`}
                  >
                    <AppImage
                      src={event.postImage}
                      alt=""
                      fill
                      sizes="128px"
                      cloudinary={{ width: 256, height: 160, crop: "fill" }}
                      className="object-cover transition-transform duration-200 group-hover:scale-105"
                    />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openPostModal(event)}
                    className="hidden h-20 w-28 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-slate-400 transition-colors hover:border-primary-400 hover:text-primary-700 sm:flex dark:border-slate-700 dark:bg-slate-800/50"
                    title="Upload event poster image"
                  >
                    <Icon name="upload" size={16} />
                    <span className="text-xs font-semibold">Add Flyer</span>
                  </button>
                )}

                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-bold uppercase text-slate-600 dark:bg-slate-800 dark:text-slate-300">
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
                    {event.isPosted ? (
                      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                        Posted
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
                        Draft
                      </span>
                    )}
                  </div>

                  <h3 className="truncate text-sm font-bold text-slate-900 dark:text-slate-100">
                    {event.title}
                  </h3>
                  <p className="line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                    {event.description}
                  </p>

                  <div className="mt-1 flex flex-wrap items-center gap-4 text-xs text-slate-500 dark:text-slate-400">
                    <span className="flex items-center gap-1">
                      <Icon name="clock" size={13} />
                      {formatTime12h(event.time) || event.time}
                    </span>
                    <span className="flex items-center gap-1">
                      <Icon name="location" size={13} />
                      {event.location}
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:self-center">
                  <button
                    type="button"
                    onClick={() => openPostModal(event)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition-colors hover:border-primary-400 hover:bg-white hover:text-primary-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                  >
                    <Icon name="upload" size={14} />
                    <span>{event.postImage ? "Flyer" : "Add Flyer"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleTogglePost(event)}
                    className={`inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold shadow-xs transition-all ${
                      event.isPosted
                        ? "border border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
                        : "border border-dashed border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    <Icon name={event.isPosted ? "check" : "arrow"} size={13} />
                    <span>{event.isPosted ? "Posted" : "Post"}</span>
                  </button>

                  <IconButton
                    label={`Edit ${event.title}`}
                    onClick={() => openEditEvent(event)}
                  >
                    <Icon name="pencil" size={16} />
                  </IconButton>
                  <IconButton
                    label={`Delete ${event.title}`}
                    onClick={() => setPendingDelete(event)}
                    variant="danger"
                  >
                    <Icon name="trash" size={16} />
                  </IconButton>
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

      {/* Event Post Modal */}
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
                <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                  Event Post &amp; Flyer
                </span>
                <h2 id="post-modal-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {postModalEvent.title}
                </h2>
              </div>
              <button
                aria-label="Close post editor"
                className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                onClick={closePostModal}
                type="button"
              >
                <Icon name="x" size={19} />
              </button>
            </header>

            <div className="flex flex-col gap-5 py-5">
              <div>
                <label className="mb-2 block text-xs font-bold text-slate-700 dark:text-slate-300">
                  Event Poster / Flyer
                </label>

                {postDraftImage ? (
                  <div className="relative flex h-56 w-full items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                    <AppImage
                      src={postDraftImage}
                      alt="Event Post Preview"
                      fill
                      sizes="(max-width: 640px) 100vw, 480px"
                      cloudinary={{ width: 900, crop: "limit" }}
                      className="object-cover"
                    />
                    <div className="absolute inset-0 flex items-end justify-between bg-gradient-to-t from-black/70 via-transparent to-transparent p-4">
                      <span className="text-xs font-semibold text-white">Current Flyer</span>
                      <div className="flex gap-2">
                        <Button
                          variant="light"
                          size="sm"
                          disabled={uploadingPostFlyer}
                          onClick={() => postFileInput.current?.click()}
                          type="button"
                        >
                          {uploadingPostFlyer ? "Uploading..." : "Change"}
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => setPostDraftImage("")}
                          type="button"
                        >
                          Remove
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={uploadingPostFlyer}
                    onClick={() => postFileInput.current?.click()}
                    className="flex w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50/70 p-8 text-center transition-colors hover:border-primary-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800/40"
                  >
                    <Icon name="upload" size={24} className="text-primary-700 dark:text-primary-300" />
                    <strong className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {uploadingPostFlyer ? "Uploading flyer..." : "Upload Event Post Flyer"}
                    </strong>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      JPG, PNG, or WebP (max 5 MB).
                    </p>
                  </button>
                )}

                <input
                  type="file"
                  ref={postFileInput}
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleUploadPostFlyer(e)}
                />
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/60 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                <div>
                  <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                    Publish Event Post to Students
                  </strong>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {postDraftPublished ? "Marked as posted." : "Saved as draft."}
                  </p>
                </div>
                <label className="flex cursor-pointer items-center gap-3">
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
                </label>
              </div>

              {postError && (
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">{postError}</p>
              )}
            </div>

            <footer className="flex justify-end gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
              <Button variant="ghost" size="sm" onClick={closePostModal} type="button">
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={savingPost || uploadingPostFlyer}
                onClick={() => void savePostSettings()}
                type="button"
              >
                {savingPost ? "Saving..." : "Save Post Changes"}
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
            <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
              Public calendar
            </span>
            <h2 id="event-modal-title" className="text-xl font-bold text-slate-900 dark:text-slate-100">
              {eventModal === "edit" ? "Edit Event" : "Create Event"}
            </h2>
          </div>
          <button
            aria-label="Close event editor"
            className="grid size-9 pointer-coarse:size-11 cursor-pointer place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            onClick={closeEventModal}
            type="button"
          >
            <Icon name="x" size={19} />
          </button>
        </header>

        <form onSubmit={handleSaveEvent} className="py-4">
          <div className="flex flex-col gap-4">
            <FloatingField
              autoFocus
              id="managedEventTitle"
              label="Title"
              onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
              required
              type="text"
              value={draft.title}
            />

            <div className="grid grid-cols-1 gap-4 xs:grid-cols-2">
              <Dropdown
                fullWidth
                id="eventType"
                label="Type"
                onChange={(value) =>
                  setDraft((current) => ({ ...current, type: value as EventType }))
                }
                options={[
                  { value: "Match", label: "Match" },
                  { value: "Announcement", label: "Announcement" },
                ]}
                size="lg"
                value={draft.type}
              />

              <Dropdown
                fullWidth
                id="eventStatus"
                label="Status"
                onChange={(value) =>
                  setDraft((current) => ({ ...current, status: value as EventStatus }))
                }
                options={[
                  { value: "Scheduled", label: "Scheduled" },
                  { value: "Cancelled", label: "Cancelled" },
                  { value: "Completed", label: "Completed" },
                ]}
                size="lg"
                value={draft.status}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DatePickerField
                buttons={["today", "clear"]}
                id="managedEventDate"
                label="Date"
                onChange={(value) => setDraft((current) => ({ ...current, date: value }))}
                required
                value={draft.date}
              />
              <TimePickerField
                id="managedEventTime"
                label="Time"
                onChange={(value) => setDraft((current) => ({ ...current, time: value }))}
                required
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
              required
              type="text"
              value={draft.location}
            />

            <div className="flex flex-col gap-1">
              <label
                htmlFor="eventDesc"
                className="text-xs font-semibold text-slate-600 dark:text-slate-400"
              >
                Description
              </label>
              <textarea
                id="eventDesc"
                rows={3}
                className="w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 focus:border-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/12 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-200 dark:focus:ring-slate-200/15"
                placeholder="Describe the event or announcement"
                onChange={(event) =>
                  setDraft((current) => ({ ...current, description: event.target.value }))
                }
                value={draft.description}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
              <div className="flex items-center gap-3">
                <div className="relative flex h-14 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-200 dark:border-slate-700 dark:bg-slate-700">
                  {draft.postImage ? (
                    <AppImage
                      src={draft.postImage}
                      alt=""
                      fill
                      sizes="80px"
                      cloudinary={{ width: 160, height: 112, crop: "fill" }}
                      className="object-cover"
                    />
                  ) : (
                    <Icon name="upload" size={20} className="text-slate-500 dark:text-slate-400" />
                  )}
                </div>
                <div>
                  <strong className="block text-sm font-bold text-slate-900 dark:text-slate-100">
                    Event Post Flyer
                  </strong>
                  <p className="text-xs text-slate-500 dark:text-slate-400">JPG, PNG, or WebP (max 5 MB).</p>
                </div>
              </div>

              <input
                type="file"
                ref={createModalFileInput}
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => void handleUploadCreateFlyer(e)}
              />
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  disabled={uploadingCreateFlyer}
                  onClick={() => createModalFileInput.current?.click()}
                >
                  {uploadingCreateFlyer ? "Uploading..." : draft.postImage ? "Change" : "Add Flyer"}
                </Button>
                {draft.postImage && (
                  <Button
                    variant="danger"
                    size="sm"
                    type="button"
                    onClick={() => setDraft((cur) => ({ ...cur, postImage: "" }))}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-800/40">
              <input
                type="checkbox"
                checked={draft.isPosted}
                onChange={(e) => setDraft((cur) => ({ ...cur, isPosted: e.target.checked }))}
                className="h-4 w-4 rounded border-slate-300 text-primary-700 focus:ring-primary-700"
              />
              <div>
                <strong className="block text-xs font-bold text-slate-900 dark:text-slate-100">
                  Post to Student Portal Immediately
                </strong>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Make this event flyer visible on the public calendar.
                </p>
              </div>
            </label>

            {formError && (
              <span className="text-xs font-semibold text-red-600 dark:text-red-400">
                {formError}
              </span>
            )}
          </div>

          <footer className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
            {eventModal === "edit" && editingId ? (
              <Button
                variant="danger"
                size="sm"
                disabled={saving}
                onClick={() => {
                  const target = events.find((item) => item.id === editingId) ?? null;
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
                onClick={closeEventModal}
                type="button"
                disabled={saving}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                type="submit"
                disabled={saving || uploadingCreateFlyer}
              >
                {saving
                  ? "Saving..."
                  : eventModal === "edit"
                  ? "Save Changes"
                  : "Create Event"}
              </Button>
            </div>
          </footer>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(pendingDelete)}
        title="Delete this event?"
        description={
          pendingDelete
            ? `"${pendingDelete.title}" will be permanently removed from the calendar. This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete event"
        loading={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => void handleConfirmDeleteEvent()}
      />
    </div>
  );
}

export { EventsManagement };
