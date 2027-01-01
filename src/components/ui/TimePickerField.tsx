"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import FloatingField from "./FloatingField";
import Icon from "../icons/Icon";
import {
  formatTime12h,
  formatTime24h,
  parseTimeString,
} from "@/lib/utils/dateInput";

export type TimePickerFieldProps = {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  helper?: string;
  error?: string;
  valid?: boolean;
  required?: boolean;
  disabled?: boolean;
  minuteStep?: number;
  displayFormat?: "12h" | "24h";
  minTime?: string;
  maxTime?: string;
  className?: string;
};

type PopupPosition = {
  top: number;
  left: number;
  width: number;
};

const VIEWPORT_EDGE = 8;
const POPUP_GAP = 8;
const HOURS_12 = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const HOURS_24 = Array.from({ length: 24 }, (_, i) => i);

function toTotalMinutes(hours: number, minutes: number): number {
  return hours * 60 + minutes;
}

function buildMinuteOptions(step: number, selectedMinute: number | null): number[] {
  const safeStep = Number.isFinite(step) && step >= 1 && step <= 30 ? Math.floor(step) : 5;
  const set = new Set<number>();
  for (let m = 0; m < 60; m += safeStep) {
    set.add(m);
  }
  if (selectedMinute !== null && selectedMinute >= 0 && selectedMinute < 60) {
    set.add(selectedMinute);
  }
  return Array.from(set).sort((a, b) => a - b);
}

/**
 * Reusable themed time picker wrapped in the app's `FloatingField` design.
 * Always emits strict 24-hour `"HH:MM"` values (or `""` on Clear) while displaying
 * a friendly 12-hour or 24-hour label inside the field.
 * Uses a viewport-positioned portal so it works cleanly inside modals and scroll containers.
 */
export default function TimePickerField({
  id,
  label,
  value,
  onChange,
  placeholder = "Select time",
  helper,
  error,
  valid,
  required,
  disabled,
  minuteStep = 5,
  displayFormat = "12h",
  minTime,
  maxTime,
  className = "",
}: TimePickerFieldProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const popupRef = useRef<HTMLDivElement | null>(null);
  const activeHourRef = useRef<HTMLButtonElement | null>(null);
  const activeMinuteRef = useRef<HTMLButtonElement | null>(null);
  const [open, setOpen] = useState(false);
  const [popupPos, setPopupPos] = useState<PopupPosition | null>(null);
  const [manualInput, setManualInput] = useState("");

  const parsed = useMemo(() => parseTimeString(value), [value]);
  const parsedMin = useMemo(() => parseTimeString(minTime), [minTime]);
  const parsedMax = useMemo(() => parseTimeString(maxTime), [maxTime]);

  const minTotal = parsedMin ? toTotalMinutes(parsedMin.hours, parsedMin.minutes) : 0;
  const maxTotal = parsedMax ? toTotalMinutes(parsedMax.hours, parsedMax.minutes) : 23 * 60 + 59;

  const is24h = displayFormat === "24h";
  const selectedHour24 = parsed?.hours ?? null;
  const selectedMinute = parsed?.minutes ?? null;
  const selectedPeriod: "AM" | "PM" = parsed ? (parsed.hours >= 12 ? "PM" : "AM") : "PM";
  const selectedHour12 = parsed ? (parsed.hours % 12 === 0 ? 12 : parsed.hours % 12) : null;

  const minuteOptions = useMemo(
    () => buildMinuteOptions(minuteStep, selectedMinute),
    [minuteStep, selectedMinute]
  );

  const displayValue = useMemo(() => {
    if (!parsed) return "";
    return is24h ? formatTime24h(parsed.hours, parsed.minutes) : formatTime12h(parsed);
  }, [parsed, is24h]);

  useEffect(() => {
    setManualInput(displayValue);
  }, [displayValue, open]);

  const isInRange = useCallback(
    (hours24: number, minutes: number) => {
      const total = toTotalMinutes(hours24, minutes);
      return total >= minTotal && total <= maxTotal;
    },
    [minTotal, maxTotal]
  );

  const isHour12Disabled = useCallback(
    (hour12: number) => {
      const hour24 = selectedPeriod === "AM" ? (hour12 === 12 ? 0 : hour12) : hour12 === 12 ? 12 : hour12 + 12;
      if (selectedHour24 === hour24) return false;
      const start = toTotalMinutes(hour24, 0);
      const end = toTotalMinutes(hour24, 59);
      return end < minTotal || start > maxTotal;
    },
    [selectedPeriod, selectedHour24, minTotal, maxTotal]
  );

  const isHour24Disabled = useCallback(
    (hour24: number) => {
      if (selectedHour24 === hour24) return false;
      const start = toTotalMinutes(hour24, 0);
      const end = toTotalMinutes(hour24, 59);
      return end < minTotal || start > maxTotal;
    },
    [selectedHour24, minTotal, maxTotal]
  );

  const isPeriodDisabled = useCallback(
    (period: "AM" | "PM") => {
      if (parsed && selectedPeriod === period) return false;
      const start = period === "AM" ? 0 : 12 * 60;
      const end = period === "AM" ? 11 * 60 + 59 : 23 * 60 + 59;
      return end < minTotal || start > maxTotal;
    },
    [parsed, selectedPeriod, minTotal, maxTotal]
  );

  const isMinuteDisabled = useCallback(
    (minute: number) => {
      if (selectedMinute === minute && parsed !== null) return false;
      const baseHour = selectedHour24 ?? (selectedPeriod === "AM" ? 9 : 16);
      return !isInRange(baseHour, minute);
    },
    [selectedMinute, parsed, selectedHour24, selectedPeriod, isInRange]
  );

  const closePopup = useCallback((returnFocus = false) => {
    setOpen(false);
    setPopupPos(null);
    if (returnFocus) {
      const input = wrapperRef.current?.querySelector("input");
      input?.focus({ preventScroll: true });
    }
  }, []);

  const toggleOpen = useCallback(() => {
    if (disabled) return;
    setOpen((prev) => !prev);
  }, [disabled]);

  const updatePosition = useCallback(() => {
    const input = wrapperRef.current?.querySelector("input") ?? wrapperRef.current;
    if (!input) return;

    const rect = input.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
    const viewportHeight = window.innerHeight;
    const width = Math.min(is24h ? 224 : 264, viewportWidth - VIEWPORT_EDGE * 2);
    const height = popupRef.current?.offsetHeight || 308;

    const spaceBelow = viewportHeight - rect.bottom - POPUP_GAP - VIEWPORT_EDGE;
    const spaceAbove = rect.top - POPUP_GAP - VIEWPORT_EDGE;
    const placeAbove = height > spaceBelow && spaceAbove > spaceBelow;

    const rawTop = placeAbove ? rect.top - height - POPUP_GAP : rect.bottom + POPUP_GAP;
    const top = Math.max(VIEWPORT_EDGE, Math.min(rawTop, viewportHeight - height - VIEWPORT_EDGE));
    const left = Math.max(VIEWPORT_EDGE, Math.min(rect.left, viewportWidth - width - VIEWPORT_EDGE));

    setPopupPos({ top: Math.round(top), left: Math.round(left), width });
  }, [is24h]);

  useEffect(() => {
    if (!open) return;
    updatePosition();

    const handleViewportChange = () => updatePosition();
    window.addEventListener("resize", handleViewportChange);
    document.addEventListener("scroll", handleViewportChange, true);
    return () => {
      window.removeEventListener("resize", handleViewportChange);
      document.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [open, updatePosition]);

  // Auto-scroll active hour and minute into view when opening
  useEffect(() => {
    if (!open || !popupPos) return;
    activeHourRef.current?.scrollIntoView({ block: "center" });
    activeMinuteRef.current?.scrollIntoView({ block: "center" });
  }, [open, popupPos === null]);

  // Close when clicking outside
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (wrapperRef.current?.contains(target) || popupRef.current?.contains(target)) {
        return;
      }
      closePopup(false);
    };
    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => document.removeEventListener("pointerdown", handlePointerDown, true);
  }, [open, closePopup]);

  // Capture Escape so enclosing modals stay open
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        closePopup(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [open, closePopup]);

  useEffect(() => {
    if (disabled && open) {
      closePopup(false);
    }
  }, [disabled, open, closePopup]);

  const handleSelectHour12 = (hour12: number) => {
    const hour24 = selectedPeriod === "AM" ? (hour12 === 12 ? 0 : hour12) : hour12 === 12 ? 12 : hour12 + 12;
    let nextMinute = selectedMinute ?? 0;
    if (!isInRange(hour24, nextMinute)) {
      const candidate = minuteOptions.find((m) => isInRange(hour24, m));
      if (candidate !== undefined) nextMinute = candidate;
    }
    onChange(formatTime24h(hour24, nextMinute));
  };

  const handleSelectHour24 = (hour24: number) => {
    let nextMinute = selectedMinute ?? 0;
    if (!isInRange(hour24, nextMinute)) {
      const candidate = minuteOptions.find((m) => isInRange(hour24, m));
      if (candidate !== undefined) nextMinute = candidate;
    }
    onChange(formatTime24h(hour24, nextMinute));
  };

  const handleSelectMinute = (minute: number) => {
    const baseHour = selectedHour24 ?? (selectedPeriod === "AM" ? 9 : 16);
    onChange(formatTime24h(baseHour, minute));
  };

  const handleSelectPeriod = (period: "AM" | "PM") => {
    let nextHour24: number;
    let nextMinute = selectedMinute ?? 0;

    if (selectedHour24 === null) {
      nextHour24 = period === "AM" ? 9 : 16;
    } else if (period === "AM" && selectedHour24 >= 12) {
      nextHour24 = selectedHour24 - 12;
    } else if (period === "PM" && selectedHour24 < 12) {
      nextHour24 = selectedHour24 + 12;
    } else {
      nextHour24 = selectedHour24;
    }

    if (!isInRange(nextHour24, nextMinute)) {
      const start = period === "AM" ? 0 : 12 * 60;
      const end = period === "AM" ? 11 * 60 + 59 : 23 * 60 + 59;
      const clamped = Math.max(start, Math.min(end, Math.max(minTotal, Math.min(maxTotal, toTotalMinutes(nextHour24, nextMinute)))));
      nextHour24 = Math.floor(clamped / 60);
      nextMinute = clamped % 60;
    }

    onChange(formatTime24h(nextHour24, nextMinute));
  };

  const handleNow = () => {
    const now = new Date();
    const safeStep = Number.isFinite(minuteStep) && minuteStep >= 1 && minuteStep <= 30 ? Math.floor(minuteStep) : 5;
    let total = now.getHours() * 60 + Math.round(now.getMinutes() / safeStep) * safeStep;
    total = Math.max(0, Math.min(23 * 60 + 59, total));
    total = Math.max(minTotal, Math.min(maxTotal, total));
    onChange(formatTime24h(Math.floor(total / 60), total % 60));
  };

  const commitManualInput = () => {
    const trimmed = manualInput.trim();
    if (!trimmed) {
      if (!required) {
        onChange("");
      } else {
        setManualInput(displayValue);
      }
      return;
    }
    const parsedInput = parseTimeString(trimmed);
    if (!parsedInput || !isInRange(parsedInput.hours, parsedInput.minutes)) {
      setManualInput(displayValue);
      return;
    }
    const next24h = formatTime24h(parsedInput.hours, parsedInput.minutes);
    onChange(next24h);
    setManualInput(is24h ? next24h : formatTime12h(parsedInput));
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (disabled) return;
    if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) setOpen(true);
    }
  };

  return (
    <div ref={wrapperRef} className={`w-full ${className}`}>
      <FloatingField
        action={
          <button
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-label={`Choose ${label.toLowerCase()}`}
            className="grid size-9 cursor-pointer place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:size-11 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            disabled={disabled}
            onClick={toggleOpen}
            onMouseDown={(event) => event.preventDefault()}
            type="button"
          >
            <Icon name="clock" size={16} />
          </button>
        }
        className={disabled ? "[&_input]:tabular-nums" : "[&_input]:cursor-pointer [&_input]:tabular-nums"}
        disabled={disabled}
        error={error}
        helper={helper}
        id={id}
        label={label}
        onChange={() => {}}
        onClick={toggleOpen}
        onKeyDown={handleInputKeyDown}
        placeholder={placeholder}
        readOnly
        required={required}
        type="text"
        valid={valid}
        value={displayValue}
      />

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            aria-label={label}
            className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl shadow-slate-900/15 ring-1 ring-black/[0.02] dark:border-slate-700 dark:bg-slate-800 dark:shadow-black/50"
            ref={popupRef}
            role="dialog"
            style={
              {
                position: "fixed",
                zIndex: 1100,
                visibility: popupPos ? "visible" : "hidden",
                top: popupPos?.top ?? 0,
                left: popupPos?.left ?? 0,
                width: popupPos?.width ?? (is24h ? 224 : 264),
              } satisfies CSSProperties
            }
          >
            {/* Header with exact-time input */}
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-3 py-2 dark:border-slate-700/80">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {label}
              </span>
              <input
                aria-label={`Type ${label.toLowerCase()}`}
                className="w-24 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-right font-mono text-base font-bold tabular-nums text-slate-900 transition-colors focus:border-primary-700 focus:bg-white focus:outline-none sm:text-xs dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-100 dark:focus:border-primary-500 dark:focus:bg-slate-900"
                onBlur={commitManualInput}
                onChange={(event) => setManualInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    commitManualInput();
                    event.currentTarget.blur();
                  }
                }}
                placeholder={is24h ? "HH:MM" : "4:00 PM"}
                type="text"
                value={manualInput}
              />
            </div>

            {/* Columns */}
            <div
              className={
                is24h
                  ? "grid grid-cols-2 gap-2 p-2.5"
                  : "grid grid-cols-[1fr_1fr_72px] gap-1.5 p-2.5"
              }
            >
              {/* Hours */}
              <div className="flex flex-col">
                <span className="mb-1 text-center text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  HR
                </span>
                <div className="no-scrollbar flex h-48 flex-col gap-0.5 overflow-y-auto rounded-lg bg-slate-50/70 p-1 dark:bg-slate-900/40">
                  {(is24h ? HOURS_24 : HOURS_12).map((hour) => {
                    const isSelected = is24h ? selectedHour24 === hour : selectedHour12 === hour;
                    const isItemDisabled = is24h ? isHour24Disabled(hour) : isHour12Disabled(hour);
                    const formatted = is24h
                      ? String(hour).padStart(2, "0")
                      : hour === 12
                      ? "12"
                      : String(hour).padStart(2, "0");

                    return (
                      <button
                        aria-pressed={isSelected}
                        className={`flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-md font-mono text-xs font-semibold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-35 pointer-coarse:h-11 ${
                          isSelected
                            ? "bg-primary-700 text-white shadow-xs dark:bg-primary-600"
                            : "text-slate-700 hover:bg-primary-50 hover:text-primary-800 dark:text-slate-200 dark:hover:bg-primary-950/50 dark:hover:text-primary-300"
                        }`}
                        disabled={isItemDisabled}
                        key={hour}
                        onClick={() => (is24h ? handleSelectHour24(hour) : handleSelectHour12(hour))}
                        ref={isSelected ? activeHourRef : null}
                        type="button"
                      >
                        {formatted}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Minutes */}
              <div className="flex flex-col">
                <span className="mb-1 text-center text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  MIN
                </span>
                <div className="no-scrollbar flex h-48 flex-col gap-0.5 overflow-y-auto rounded-lg bg-slate-50/70 p-1 dark:bg-slate-900/40">
                  {minuteOptions.map((minute) => {
                    const isSelected = selectedMinute === minute && parsed !== null;
                    const isItemDisabled = isMinuteDisabled(minute);
                    return (
                      <button
                        aria-pressed={isSelected}
                        className={`flex h-9 shrink-0 cursor-pointer items-center justify-center rounded-md font-mono text-xs font-semibold tabular-nums transition-colors disabled:cursor-not-allowed disabled:opacity-35 pointer-coarse:h-11 ${
                          isSelected
                            ? "bg-primary-700 text-white shadow-xs dark:bg-primary-600"
                            : "text-slate-700 hover:bg-primary-50 hover:text-primary-800 dark:text-slate-200 dark:hover:bg-primary-950/50 dark:hover:text-primary-300"
                        }`}
                        disabled={isItemDisabled}
                        key={minute}
                        onClick={() => handleSelectMinute(minute)}
                        ref={isSelected ? activeMinuteRef : null}
                        type="button"
                      >
                        {String(minute).padStart(2, "0")}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* AM / PM */}
              {!is24h && (
                <div className="flex flex-col">
                  <span className="mb-1 text-center text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    AM/PM
                  </span>
                  <div className="flex h-48 flex-col gap-1.5 rounded-lg bg-slate-50/70 p-1 dark:bg-slate-900/40">
                    {(["AM", "PM"] as const).map((period) => {
                      const isSelected = parsed !== null && selectedPeriod === period;
                      const isItemDisabled = isPeriodDisabled(period);
                      return (
                        <button
                          aria-pressed={isSelected}
                          className={`flex h-10 shrink-0 cursor-pointer items-center justify-center rounded-md text-xs font-bold tracking-wide transition-colors disabled:cursor-not-allowed disabled:opacity-35 pointer-coarse:h-11 ${
                            isSelected
                              ? "bg-primary-700 text-white shadow-xs dark:bg-primary-600"
                              : "text-slate-700 hover:bg-primary-50 hover:text-primary-800 dark:text-slate-200 dark:hover:bg-primary-950/50 dark:hover:text-primary-300"
                          }`}
                          disabled={isItemDisabled}
                          key={period}
                          onClick={() => handleSelectPeriod(period)}
                          type="button"
                        >
                          {period}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-2.5 py-2 dark:border-slate-700/80">
              <div className="flex items-center gap-1">
                {!required && Boolean(value) && (
                  <button
                    className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700/60 dark:hover:text-slate-200"
                    onClick={() => onChange("")}
                    type="button"
                  >
                    Clear
                  </button>
                )}
                <button
                  className="cursor-pointer rounded-md px-2 py-1 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-50 dark:text-primary-300 dark:hover:bg-primary-950/50"
                  onClick={handleNow}
                  type="button"
                >
                  Now
                </button>
              </div>
              <button
                className="cursor-pointer rounded-lg bg-primary-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-primary-800 dark:bg-primary-600 dark:hover:bg-primary-700"
                onClick={() => closePopup(true)}
                type="button"
              >
                Done
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}

export { TimePickerField };
