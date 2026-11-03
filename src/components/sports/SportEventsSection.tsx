"use client";

import { useState, useEffect, useMemo } from "react";
import Icon from "@/components/icons/Icon";
import StatusPill from "@/components/ui/StatusPill";
import Modal from "@/components/ui/Modal";
import type { SportEvent } from "@/types/event";
import { getSportEvents } from "@/data/mockSportEvents";

export type SportEventsSectionProps = {
  sportName: string;
  displayName: string;
};

export default function SportEventsSection({
  sportName,
  displayName,
}: SportEventsSectionProps) {
  const [filter, setFilter] = useState<"all" | "upcoming" | "completed">("all");
  const [selectedEvent, setSelectedEvent] = useState<SportEvent | null>(null);
  const [events, setEvents] = useState<SportEvent[]>(() =>
    getSportEvents(sportName)
  );

  // Sync with localStorage so admin updates reflect in real time
  useEffect(() => {
    const loadEvents = () => {
      if (typeof window === "undefined") return;
      const key = `sport_events_${sportName.toLowerCase()}`;
      const saved = localStorage.getItem(key);
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) {
            const mapped: SportEvent[] = parsed.map((item, idx) => ({
              id: item.id || `custom-${idx}`,
              sport: displayName,
              title: item.title,
              type: item.type || "Match",
              date: item.date,
              time: item.time ? `${item.time}` : "Time TBA",
              location: item.location || "University Grounds",
              status:
                item.status === "Scheduled"
                  ? "Upcoming"
                  : item.status === "Completed"
                  ? "Completed"
                  : "Upcoming",
              description:
                item.description || "Official university sports event fixture.",
              flyerImage:
                item.postImage ||
                item.flyerImage ||
                "https://images.unsplash.com/photo-1502904550040-7534597429ae?auto=format&fit=crop&w=800&h=800&q=80",
              admissionFee: "Free Entry · Spectators Welcome",
              isPosted: item.isPosted ?? true,
            }));
            setEvents(mapped);
            return;
          }
        } catch (err) {
          console.warn("Failed to parse saved events:", err);
        }
      }
      setEvents(getSportEvents(sportName));
    };

    loadEvents();
    window.addEventListener("storage", loadEvents);
    return () => {
      window.removeEventListener("storage", loadEvents);
    };
  }, [sportName, displayName]);

  // Counts
  const counts = useMemo(() => {
    const upcoming = events.filter(
      (e) => e.status.toLowerCase() === "upcoming"
    ).length;
    const completed = events.filter(
      (e) => e.status.toLowerCase() === "completed"
    ).length;
    return { all: events.length, upcoming, completed };
  }, [events]);

  // Filtered events
  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      const statusLower = ev.status.toLowerCase();
      if (filter === "upcoming" && statusLower !== "upcoming") return false;
      if (filter === "completed" && statusLower !== "completed") return false;
      return true;
    });
  }, [events, filter]);

  // Generate standard .ics calendar file
  const handleAddToCalendar = (event: SportEvent) => {
    try {
      const title = `${event.title} - ${displayName}`;
      const description = `${event.description}\nVenue: ${event.location}\nTime: ${event.time}`;
      const location = event.location;

      const dateParts = event.date.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
      let dateString = "20250518";
      if (dateParts) {
        const months: Record<string, string> = {
          jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06",
          jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12"
        };
        const day = dateParts[1].padStart(2, "0");
        const month = months[dateParts[2].substring(0, 3).toLowerCase()] || "05";
        const year = dateParts[3];
        dateString = `${year}${month}${day}`;
      }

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
    <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-6 md:p-8 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      {/* HEADER MATCHING OTHER TABS */}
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

        {/* Minimal status filter pills */}
        <div className="flex items-center gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-50/80 p-1 self-start sm:self-end max-w-full dark:border-slate-800 dark:bg-slate-800/60">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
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
            className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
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
            className={`whitespace-nowrap rounded-md px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
              filter === "completed"
                ? "bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
            }`}
          >
            Past ({counts.completed})
          </button>
        </div>
      </div>

      {/* EMPTY STATE */}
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

      {/* COMPACT & BALANCED EVENT CARDS (Side-by-side on Mobile & Desktop) */}
      {filteredEvents.length > 0 && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredEvents.map((event) => {
            const isUpcoming = event.status.toLowerCase() === "upcoming";

            return (
              <article
                key={event.id}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 sm:p-4 shadow-xs transition-all hover:border-primary-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
              >
                {/* Top Section: 1:1 Flyer Thumbnail + Information Side-by-Side */}
                <div className="flex items-start gap-3 sm:gap-4">
                  {/* 1:1 Aspect Ratio Flyer Thumbnail */}
                  <div
                    onClick={() => setSelectedEvent(event)}
                    className="relative aspect-square w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-slate-950 border border-slate-100 dark:border-slate-800"
                    title="Click to view flyer"
                  >
                    <img
                      src={event.flyerImage}
                      alt={event.title}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.src =
                          "https://images.unsplash.com/photo-1502904550040-7534597429ae?auto=format&fit=crop&w=800&h=800&q=80";
                      }}
                    />
                    <div className="absolute inset-0 bg-black/25 opacity-0 transition-opacity group-hover:opacity-100 flex items-center justify-center">
                      <span className="grid h-6 w-6 place-items-center rounded-full bg-white/90 text-slate-900 shadow-xs">
                        <Icon name="eye" size={13} />
                      </span>
                    </div>
                  </div>

                  {/* Information Column */}
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div>
                      {/* Top Badges Row */}
                      <div className="flex items-center justify-between gap-1.5">
                        <StatusPill
                          tone={isUpcoming ? "success" : "neutral"}
                          size="sm"
                        >
                          {event.status}
                        </StatusPill>
                        <span className="text-[10px] sm:text-[11px] font-semibold text-slate-400 dark:text-slate-500 uppercase tracking-wider truncate">
                          {event.type}
                        </span>
                      </div>

                      {/* Event Title */}
                      <h3
                        onClick={() => setSelectedEvent(event)}
                        className="mt-1.5 text-sm sm:text-base font-bold text-slate-900 hover:text-primary-700 dark:text-slate-100 dark:group-hover:text-primary-400 transition-colors line-clamp-2 leading-snug cursor-pointer"
                      >
                        {event.title}
                      </h3>

                      {/* Date, Time & Venue */}
                      <div className="mt-1.5 space-y-0.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                        <p className="flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-300 truncate">
                          <Icon
                            name="calendar"
                            size={13}
                            className="text-primary-700 dark:text-primary-400 shrink-0"
                          />
                          <span className="truncate">{event.date}</span>
                          <span className="text-slate-300 dark:text-slate-700">•</span>
                          <span className="truncate">{event.time}</span>
                        </p>
                        <p className="flex items-center gap-1.5 truncate">
                          <Icon
                            name="location"
                            size={13}
                            className="text-slate-400 shrink-0"
                          />
                          <span className="truncate">{event.location}</span>
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Card Action Footer: Full-Width Divider */}
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 dark:border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => setSelectedEvent(event)}
                    className="text-xs font-semibold text-primary-700 hover:text-primary-900 dark:text-primary-400 dark:hover:text-primary-300 transition-colors cursor-pointer"
                  >
                    View details
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddToCalendar(event)}
                    className="flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 transition-colors cursor-pointer"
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

      {/* EVENT DETAILS & FLYER MODAL */}
      <Modal
        isOpen={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        size="lg"
        ariaLabelledBy="event-dialog-title"
      >
        {selectedEvent && (
          <div>
            {/* Modal Header */}
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-400">
                  {selectedEvent.type}
                </span>
                <h2
                  id="event-dialog-title"
                  className="mt-0.5 text-base sm:text-xl font-bold text-slate-900 leading-snug dark:text-slate-100"
                >
                  {selectedEvent.title}
                </h2>
              </div>
              <button
                aria-label="Close event details"
                autoFocus
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer dark:hover:bg-slate-800 dark:hover:text-slate-200"
                onClick={() => setSelectedEvent(null)}
                type="button"
              >
                <Icon name="x" size={19} />
              </button>
            </div>

            {/* Modal Content */}
            <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
              {/* 1:1 Aspect Ratio Flyer in Modal */}
              <a
                href={selectedEvent.flyerImage}
                target="_blank"
                rel="noreferrer"
                title="Click to view full image"
                className="group/img relative mx-auto sm:mx-0 aspect-square w-44 h-44 sm:w-60 sm:h-60 md:w-68 md:h-68 shrink-0 overflow-hidden rounded-xl bg-slate-950 border border-slate-200 dark:border-slate-800 shadow-xs cursor-zoom-in"
              >
                <img
                  src={selectedEvent.flyerImage}
                  alt={selectedEvent.title}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover/img:scale-105"
                />
                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                  <span className="rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur-xs">
                    Enlarge
                  </span>
                </div>
              </a>

              {/* Details & Actions */}
              <div className="flex flex-1 flex-col justify-between min-w-0">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill
                      tone={
                        selectedEvent.status.toLowerCase() === "upcoming"
                          ? "success"
                          : "neutral"
                      }
                      size="sm"
                    >
                      {selectedEvent.status}
                    </StatusPill>
                    {selectedEvent.admissionFee && (
                      <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                        {selectedEvent.admissionFee}
                      </span>
                    )}
                  </div>

                  <div className="mt-3.5 space-y-1.5 rounded-xl bg-slate-50 p-3 sm:p-3.5 text-xs text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">
                    <div className="flex items-center gap-2">
                      <Icon
                        name="calendar"
                        size={14}
                        className="text-primary-700 dark:text-primary-400 shrink-0"
                      />
                      <span className="font-semibold">{selectedEvent.date}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Icon
                        name="clock"
                        size={14}
                        className="text-primary-700 dark:text-primary-400 shrink-0"
                      />
                      <span>{selectedEvent.time}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Icon
                        name="location"
                        size={14}
                        className="text-primary-700 dark:text-primary-400 shrink-0"
                      />
                      <span className="truncate">{selectedEvent.location}</span>
                    </div>
                  </div>

                  <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                    {selectedEvent.description}
                  </p>
                </div>

                <div className="mt-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 border-t border-slate-100 pt-3.5 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => handleAddToCalendar(selectedEvent)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-primary-700 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-primary-800 transition-colors cursor-pointer"
                  >
                    <Icon name="calendar" size={14} />
                    <span>Add to calendar</span>
                  </button>
                  <a
                    href={selectedEvent.flyerImage}
                    download={`${selectedEvent.title}.jpg`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 transition-colors"
                  >
                    <Icon name="download" size={14} />
                    <span>Download flyer</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
