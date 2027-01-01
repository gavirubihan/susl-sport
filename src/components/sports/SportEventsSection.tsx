"use client";

import { useState, useMemo } from "react";
import Icon from "@/components/icons/Icon";
import IconButton from "@/components/ui/IconButton";
import AppImage from "@/components/ui/AppImage";
import StatusPill from "@/components/ui/StatusPill";
import Modal from "@/components/ui/Modal";
import { formatIsoDate, getFallbackSportCover } from "@/lib/utils/sportIcon";
import { formatTime12h } from "@/lib/utils/dateInput";
import type { PublicSportEvent } from "@/lib/contracts/sports";

export type SportEventsSectionProps = {
  sportName: string;
  displayName: string;
  upcomingEvents: PublicSportEvent[];
  pastEvents: PublicSportEvent[];
};

type DisplayEvent = {
  id: string;
  title: string;
  type: string;
  isoDate: string | null;
  dateLabel: string;
  time: string;
  location: string;
  status: "Upcoming" | "Completed";
  description: string;
  flyerImage: string;
  hasCustomFlyer: boolean;
};

export default function SportEventsSection({
  sportName,
  displayName,
  upcomingEvents,
  pastEvents,
}: SportEventsSectionProps) {
  const [filter, setFilter] = useState<"all" | "upcoming" | "completed">("all");
  const [selectedEvent, setSelectedEvent] = useState<DisplayEvent | null>(null);

  const fallbackImage = useMemo(() => getFallbackSportCover(sportName), [sportName]);

  const events = useMemo<DisplayEvent[]>(() => {
    const mapEvent = (ev: PublicSportEvent, status: "Upcoming" | "Completed"): DisplayEvent => ({
      id: ev.id,
      title: ev.title,
      type: ev.type || "Event",
      isoDate: ev.date,
      dateLabel: formatIsoDate(ev.date),
      time: ev.time ? formatTime12h(ev.time) || ev.time : "Time TBA",
      location: ev.location || "University Grounds",
      status,
      description: ev.description || "Official university sports event fixture.",
      flyerImage: ev.postImage || fallbackImage,
      hasCustomFlyer: Boolean(ev.postImage),
    });

    return [
      ...upcomingEvents.map((ev) => mapEvent(ev, "Upcoming")),
      ...pastEvents.map((ev) => mapEvent(ev, "Completed")),
    ];
  }, [upcomingEvents, pastEvents, fallbackImage]);

  const counts = useMemo(() => {
    return {
      all: events.length,
      upcoming: upcomingEvents.length,
      completed: pastEvents.length,
    };
  }, [events.length, upcomingEvents.length, pastEvents.length]);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (filter === "upcoming") return ev.status === "Upcoming";
      if (filter === "completed") return ev.status === "Completed";
      return true;
    });
  }, [events, filter]);

  const handleAddToCalendar = (event: DisplayEvent) => {
    try {
      const title = `${event.title} - ${displayName}`;
      const description = `${event.description}\nVenue: ${event.location}\nTime: ${event.time}`;
      const location = event.location;

      const parsedDate = event.isoDate ? new Date(event.isoDate) : null;
      const dateObj = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : new Date();
      const yyyy = dateObj.getUTCFullYear();
      const mm = String(dateObj.getUTCMonth() + 1).padStart(2, "0");
      const dd = String(dateObj.getUTCDate()).padStart(2, "0");
      const dateString = `${yyyy}${mm}${dd}`;

      const icsContent = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        "PRODID:-//University Sports//Event Calendar//EN",
        "BEGIN:VEVENT",
        `UID:${event.id}-${Date.now()}@universitysports.edu`,
        `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").split(".")[0]}Z`,
        `DTSTART;VALUE=DATE:${dateString}`,
        `SUMMARY:${title.replace(/,/g, "\\,")}`,
        `DESCRIPTION:${description.replace(/\n/g, "\\n")}`,
        `LOCATION:${location.replace(/,/g, "\\,")}`,
        "STATUS:CONFIRMED",
        "END:VEVENT",
        "END:VCALENDAR",
      ].join("\r\n");

      const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `${event.title.replace(/[^a-zA-Z0-9]/g, "_")}.ics`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.warn("Failed to generate ICS file:", err);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-xs sm:p-6 md:p-8 dark:border-slate-800 dark:bg-slate-900">
      {/* Header */}
      <div className="mb-6 flex flex-col justify-between gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-end dark:border-slate-800">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-primary-800 dark:text-primary-400">
            Season calendar
          </span>
          <h2 className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {displayName} events
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Upcoming fixtures and recent team activities.
          </p>
        </div>

        {/* Status filter pills */}
        <div className="flex max-w-full items-center gap-1 self-start overflow-x-auto rounded-lg border border-slate-200 bg-slate-50/80 p-1 sm:self-end dark:border-slate-800 dark:bg-slate-800/60">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-all ${
              filter === "all"
                ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            All ({counts.all})
          </button>
          <button
            type="button"
            onClick={() => setFilter("upcoming")}
            className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-all ${
              filter === "upcoming"
                ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            Upcoming ({counts.upcoming})
          </button>
          <button
            type="button"
            onClick={() => setFilter("completed")}
            className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-all ${
              filter === "completed"
                ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            Past ({counts.completed})
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filteredEvents.length === 0 && (
        <div className="py-12 text-center">
          <span className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
            <Icon name="calendar" size={24} />
          </span>
          <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">
            No {filter !== "all" ? filter : ""} events scheduled
          </h3>
          <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500 dark:text-slate-400">
            Fixtures and announcements will appear here once published by the team administrator.
          </p>
        </div>
      )}

      {/* Event Cards */}
      {filteredEvents.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredEvents.map((event) => {
            const isUpcoming = event.status === "Upcoming";

            return (
              <article
                key={event.id}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs transition-all hover:border-primary-300 hover:shadow-md sm:p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-start gap-3 sm:gap-4">
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(event)}
                    aria-label={`View flyer for ${event.title}`}
                    className="group/flyer relative aspect-square h-20 w-20 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-slate-100 bg-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 sm:h-24 sm:w-24 md:h-28 md:w-28 dark:border-slate-800"
                  >
                    <AppImage
                      src={event.flyerImage}
                      alt=""
                      fill
                      sizes="(max-width: 640px) 80px, (max-width: 768px) 96px, 112px"
                      cloudinary={{ width: 240, height: 240, crop: "fill" }}
                      fallbackSrc={fallbackImage}
                      className="object-cover transition-transform duration-300 group-hover/flyer:scale-105"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/25 opacity-0 transition-opacity group-hover/flyer:opacity-100 pointer-coarse:opacity-100">
                      <span className="grid size-7 place-items-center rounded-full bg-white/90 text-slate-900 shadow-xs">
                        <Icon name="eye" size={14} />
                      </span>
                    </div>
                  </button>

                  <div className="flex min-w-0 flex-1 flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-1.5">
                        <StatusPill tone={isUpcoming ? "success" : "neutral"} size="sm">
                          {event.status}
                        </StatusPill>
                        <span className="truncate text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          {event.type}
                        </span>
                      </div>

                      <h3 className="mt-1.5 text-sm font-bold leading-snug sm:text-base">
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(event)}
                          className="line-clamp-2 cursor-pointer text-left text-slate-900 transition-colors hover:text-primary-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 dark:text-slate-100 dark:hover:text-primary-400"
                        >
                          {event.title}
                        </button>
                      </h3>

                      <div className="mt-1.5 space-y-0.5 text-xs text-slate-500 sm:text-xs dark:text-slate-400">
                        <p className="flex items-center gap-1.5 truncate font-medium text-slate-700 dark:text-slate-300">
                          <Icon
                            name="calendar"
                            size={13}
                            className="shrink-0 text-primary-700 dark:text-primary-400"
                          />
                          <span className="truncate">{event.dateLabel}</span>
                          <span className="text-slate-300 dark:text-slate-700">•</span>
                          <span className="truncate">{event.time}</span>
                        </p>
                        <p className="flex items-center gap-1.5 truncate">
                          <Icon name="location" size={13} className="shrink-0 text-slate-400" />
                          <span className="truncate">{event.location}</span>
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(event)}
                    className="cursor-pointer text-xs font-semibold text-primary-700 transition-colors hover:text-primary-900 dark:text-primary-400 dark:hover:text-primary-300"
                  >
                    View details
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddToCalendar(event)}
                    className="flex cursor-pointer items-center gap-1 text-xs font-medium text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                    title="Add to Calendar"
                  >
                    <Icon name="calendar" size={12} />
                    <span>Add to calendar</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Event Details Modal */}
      <Modal
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        size="lg"
        ariaLabelledBy="event-dialog-title"
      >
        {selectedEvent && (
          <div>
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="min-w-0 flex-1">
                <span className="text-xs font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                  {selectedEvent.type}
                </span>
                <h2
                  id="event-dialog-title"
                  className="mt-0.5 text-base font-bold leading-snug text-slate-900 sm:text-xl dark:text-slate-100"
                >
                  {selectedEvent.title}
                </h2>
              </div>
              <IconButton
                data-autofocus
                label="Close event details"
                onClick={() => setSelectedEvent(null)}
              >
                <Icon name="x" size={19} />
              </IconButton>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:gap-6">
              <a
                href={selectedEvent.flyerImage}
                target="_blank"
                rel="noreferrer"
                title="Open full image"
                className="group/img relative mx-auto aspect-square h-44 w-44 shrink-0 cursor-zoom-in overflow-hidden rounded-xl border border-slate-200 bg-slate-950 shadow-xs sm:mx-0 sm:h-60 sm:w-60 md:h-68 md:w-68 dark:border-slate-800"
              >
                <AppImage
                  src={selectedEvent.flyerImage}
                  alt={selectedEvent.title}
                  fill
                  sizes="(max-width: 640px) 176px, 272px"
                  cloudinary={{ width: 600, height: 600, crop: "fill" }}
                  fallbackSrc={fallbackImage}
                  className="object-cover transition-transform duration-300 group-hover/img:scale-105"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 transition-opacity group-hover/img:opacity-100 pointer-coarse:opacity-100">
                  <span className="rounded-full bg-black/65 px-2.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                    Enlarge
                  </span>
                </div>
              </a>

              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill
                      tone={selectedEvent.status === "Upcoming" ? "success" : "neutral"}
                      size="sm"
                    >
                      {selectedEvent.status}
                    </StatusPill>
                  </div>

                  <div className="mt-3.5 space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-700 sm:p-3.5 dark:bg-slate-800/60 dark:text-slate-300">
                    <div className="flex items-center gap-2">
                      <Icon
                        name="calendar"
                        size={14}
                        className="shrink-0 text-primary-700 dark:text-primary-400"
                      />
                      <span className="font-semibold">{selectedEvent.dateLabel}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Icon
                        name="clock"
                        size={14}
                        className="shrink-0 text-primary-700 dark:text-primary-400"
                      />
                      <span>{selectedEvent.time}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Icon
                        name="location"
                        size={14}
                        className="shrink-0 text-primary-700 dark:text-primary-400"
                      />
                      <span className="truncate">{selectedEvent.location}</span>
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {selectedEvent.description}
                  </p>
                </div>

                <div className="mt-5 flex flex-col items-stretch gap-2 border-t border-slate-100 pt-3.5 sm:flex-row sm:items-center dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleAddToCalendar(selectedEvent)}
                    className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary-700 px-3.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-primary-800"
                  >
                    <Icon name="calendar" size={14} />
                    <span>Add to calendar</span>
                  </button>
                  {selectedEvent.hasCustomFlyer && (
                    <a
                      href={selectedEvent.flyerImage}
                      download={`${selectedEvent.title}.jpg`}
                      target="_blank"
                      rel="noreferrer"
                      className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    >
                      <Icon name="download" size={14} />
                      <span>Download flyer</span>
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
