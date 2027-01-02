"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Icon from "@/components/icons/Icon";
import SportLogo from "@/components/icons/SportLogo";

export type SwitcherSportOption = {
  slug: string;
  name: string;
  logoUrl?: string | null;
  status?: "active" | "inactive";
};

export type SportSwitcherProps = {
  currentSlug: string;
  currentName: string;
  currentLogoUrl?: string | null;
  currentStatus?: "active" | "inactive" | null;
  sports: SwitcherSportOption[];
  isSuperAdmin: boolean;
  onSelect: (slug: string) => void;
};

type PopoverPosition = {
  left: number;
  width: number;
  top?: number;
  bottom?: number;
  maxHeight: number;
};

function ChevronsUpDownIcon({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={`size-4 shrink-0 stroke-current [stroke-linecap:round] [stroke-linejoin:round] stroke-[1.75] ${className}`}
      fill="none"
      viewBox="0 0 24 24"
    >
      <path d="m7 15 5 5 5-5" />
      <path d="m7 9 5-5 5 5" />
    </svg>
  );
}

export default function SportSwitcher({
  currentSlug,
  currentName,
  currentLogoUrl,
  currentStatus,
  sports,
  isSuperAdmin,
  onSelect,
}: SportSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [position, setPosition] = useState<PopoverPosition>({
    left: 8,
    width: 232,
    top: 80,
    maxHeight: 320,
  });

  const listboxId = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const options = useMemo<SwitcherSportOption[]>(() => {
    if (sports.length === 0) {
      return [
        {
          slug: currentSlug,
          name: currentName,
          logoUrl: currentLogoUrl,
          status: currentStatus ?? undefined,
        },
      ];
    }
    if (sports.some((s) => s.slug === currentSlug)) {
      return sports;
    }
    return [
      {
        slug: currentSlug,
        name: currentName,
        logoUrl: currentLogoUrl,
        status: currentStatus ?? undefined,
      },
      ...sports,
    ];
  }, [sports, currentSlug, currentName, currentLogoUrl, currentStatus]);

  const canSwitch = options.length > 1 || isSuperAdmin;
  const showSearch = options.length >= 6;

  const filteredOptions = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return options;
    return options.filter(
      (item) =>
        item.name.toLowerCase().includes(trimmed) ||
        item.slug.toLowerCase().includes(trimmed)
    );
  }, [options, query]);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const margin = 8;
    const gap = 6;
    const desiredWidth = Math.min(
      Math.max(rect.width, 232),
      window.innerWidth - margin * 2
    );
    const left = Math.min(
      Math.max(rect.left, margin),
      window.innerWidth - margin - desiredWidth
    );

    const spaceBelow = window.innerHeight - rect.bottom - gap - margin;
    const spaceAbove = rect.top - gap - margin;

    if (spaceBelow >= 220 || spaceBelow >= spaceAbove) {
      setPosition({
        left,
        width: desiredWidth,
        top: rect.bottom + gap,
        maxHeight: Math.max(180, Math.min(360, spaceBelow)),
      });
    } else {
      setPosition({
        left,
        width: desiredWidth,
        bottom: window.innerHeight - rect.top + gap,
        maxHeight: Math.max(180, Math.min(360, spaceAbove)),
      });
    }
  }, []);

  const closePopover = useCallback((restoreFocus = false) => {
    setOpen(false);
    setQuery("");
    if (restoreFocus) {
      triggerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const currentIdx = filteredOptions.findIndex((o) => o.slug === currentSlug);
    setActiveIndex(currentIdx >= 0 ? currentIdx : 0);

    const frame = window.requestAnimationFrame(() => {
      if (showSearch) {
        searchInputRef.current?.focus();
      } else {
        listRef.current?.focus();
      }
    });

    const handleResize = () => updatePosition();
    const handleScroll = (event: Event) => {
      if (popoverRef.current?.contains(event.target as Node)) return;
      updatePosition();
    };
    const handlePointerDown = (event: MouseEvent | TouchEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target)) return;
      if (popoverRef.current?.contains(target)) return;
      closePopover(false);
    };
    const handleKeyDownCapture = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closePopover(true);
      }
    };

    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", handleScroll, true);
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown);
    document.addEventListener("keydown", handleKeyDownCapture, true);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleScroll, true);
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDownCapture, true);
    };
  }, [open, updatePosition, closePopover, showSearch, currentSlug]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const activeEl = listRef.current?.querySelector<HTMLElement>(
      `[data-option-index="${activeIndex}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [open, activeIndex]);

  const handleSelect = (slug: string) => {
    closePopover(false);
    if (slug !== currentSlug) {
      onSelect(slug);
    }
  };

  const handleListKeyDown = (event: React.KeyboardEvent) => {
    if (!filteredOptions.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((prev) => (prev + 1) % filteredOptions.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((prev) => (prev - 1 + filteredOptions.length) % filteredOptions.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(filteredOptions.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      const target = filteredOptions[activeIndex];
      if (target) handleSelect(target.slug);
    }
  };

  const subtitle = isSuperAdmin
    ? "Super Admin"
    : options.length > 1
    ? `Sport Admin · ${options.length} sports`
    : "Sport Admin";

  const triggerBody = (
    <>
      <SportLogo
        slug={currentSlug}
        name={currentName}
        logoUrl={currentLogoUrl}
        variant="tile"
        size="sm"
      />
      <div className="min-w-0 flex-1 text-left">
        <div className="flex items-center gap-1.5">
          <strong className="truncate text-sm font-bold leading-tight text-slate-900 dark:text-white">
            {currentName}
          </strong>
          {currentStatus && (
            <span
              title={currentStatus === "active" ? "Active" : "Inactive"}
              className={`size-1.5 shrink-0 rounded-full ${
                currentStatus === "active"
                  ? "bg-emerald-500"
                  : "bg-slate-400 dark:bg-slate-500"
              }`}
            />
          )}
        </div>
        <span
          className={`mt-0.5 block truncate text-xs leading-tight ${
            isSuperAdmin
              ? "font-medium text-primary-700 dark:text-primary-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          {subtitle}
        </span>
      </div>
      {canSwitch && (
        <ChevronsUpDownIcon className="text-slate-400 transition-colors group-hover:text-slate-600 dark:group-hover:text-slate-200" />
      )}
    </>
  );

  if (!canSwitch) {
    return (
      <div className="flex min-h-[56px] w-full items-center gap-2.5 rounded-xl border border-slate-200/90 bg-slate-50/70 px-2.5 py-2 dark:border-slate-800 dark:bg-slate-800/50">
        {triggerBody}
      </div>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        onClick={() => setOpen((prev) => !prev)}
        className={`group flex min-h-[56px] w-full cursor-pointer items-center gap-2.5 rounded-xl border px-2.5 py-2 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 ${
          open
            ? "border-primary-300 bg-primary-50/40 shadow-xs dark:border-primary-800 dark:bg-primary-950/30"
            : "border-slate-200/90 bg-slate-50/70 hover:border-slate-300 hover:bg-slate-100/70 dark:border-slate-800 dark:bg-slate-800/50 dark:hover:border-slate-700 dark:hover:bg-slate-800"
        }`}
      >
        {triggerBody}
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            ref={popoverRef}
            style={{
              left: position.left,
              width: position.width,
              top: position.top,
              bottom: position.bottom,
              maxHeight: position.maxHeight,
            }}
            className="fixed z-[1100] flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xl ring-1 ring-slate-950/5 dark:border-slate-700 dark:bg-slate-900 dark:ring-white/5"
          >
            {/* Header */}
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-100 px-3 py-2.5 dark:border-slate-800">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Switch sport
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {options.length}
              </span>
            </div>

            {/* Search (only when 6+ sports) */}
            {showSearch && (
              <div className="shrink-0 border-b border-slate-100 p-2 dark:border-slate-800">
                <div className="relative flex items-center">
                  <span className="pointer-events-none absolute left-2.5 text-slate-400">
                    <Icon name="search" size={14} />
                  </span>
                  <input
                    ref={searchInputRef}
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={handleListKeyDown}
                    placeholder="Find a sport..."
                    aria-label="Search sports"
                    className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pl-8 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-900/12 md:text-xs dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:border-slate-200 dark:focus:bg-slate-900 dark:focus:ring-slate-200/15"
                  />
                  {query && (
                    <button
                      type="button"
                      aria-label="Clear sport search"
                      onClick={() => setQuery("")}
                      className="absolute right-1.5 grid size-6 cursor-pointer place-items-center rounded-md text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-700 dark:hover:text-slate-200"
                    >
                      <Icon name="x" size={12} />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Sport list */}
            <div
              ref={listRef}
              id={listboxId}
              role="listbox"
              aria-label="Available sports"
              tabIndex={-1}
              onKeyDown={handleListKeyDown}
              className="min-h-0 flex-1 overflow-y-auto p-1.5 focus:outline-none"
            >
              {filteredOptions.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  No sports match &ldquo;{query.trim()}&rdquo;
                </p>
              ) : (
                filteredOptions.map((item, idx) => {
                  const isSelected = item.slug === currentSlug;
                  const isHighlighted = idx === activeIndex;
                  return (
                    <button
                      key={item.slug}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      data-option-index={idx}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => handleSelect(item.slug)}
                      className={`flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors pointer-coarse:min-h-11 ${
                        isSelected
                          ? "bg-primary-50/80 text-primary-900 dark:bg-primary-950/50 dark:text-primary-200"
                          : isHighlighted
                          ? "bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white"
                          : "text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                      }`}
                    >
                      <SportLogo
                        slug={item.slug}
                        name={item.name}
                        logoUrl={item.logoUrl}
                        variant="badge"
                        size="sm"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">
                          {item.name}
                        </span>
                        {item.status === "inactive" && (
                          <span className="block text-xs text-slate-500 dark:text-slate-400">
                            Inactive
                          </span>
                        )}
                      </span>
                      {isSelected && (
                        <Icon
                          name="check"
                          size={16}
                          className="shrink-0 text-primary-700 dark:text-primary-400"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer action for Super Admin */}
            {isSuperAdmin && (
              <div className="shrink-0 border-t border-slate-100 p-1.5 dark:border-slate-800">
                <Link
                  href="/admin/sports"
                  onClick={() => closePopover(false)}
                  className="flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 hover:text-primary-700 pointer-coarse:min-h-11 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-primary-300"
                >
                  <Icon name="trophy" size={14} className="text-slate-400" />
                  <span className="flex-1">Manage all sports</span>
                  <Icon name="chevron" size={14} className="text-slate-400" />
                </Link>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}

export { SportSwitcher };
