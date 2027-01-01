"use client";

import { useEffect, useRef, useState } from "react";
import AirDatepicker, {
  type AirDatepickerButtonPresets,
  type AirDatepickerPositionCallback,
  type AirDatepickerViews,
} from "air-datepicker";
import localeEn from "air-datepicker/locale/en";
import "air-datepicker/air-datepicker.css";
import FloatingField from "./FloatingField";
import Icon from "../icons/Icon";
import { formatIsoDateLocal, parseIsoDateLocal } from "@/lib/utils/dateInput";

export type DatePickerFieldProps = {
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
  autoComplete?: string;
  view?: AirDatepickerViews;
  minDate?: Date | string;
  maxDate?: Date | string;
  buttons?: AirDatepickerButtonPresets[];
  className?: string;
};

const VIEWPORT_EDGE = 8;
const POPUP_GAP = 8;

const positionFixedInViewport: AirDatepickerPositionCallback = ({
  $datepicker,
  $target,
  $pointer,
  done,
}) => {
  const updatePosition = () => {
    const rect = $target.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
    const viewportHeight = window.innerHeight;
    const pickerWidth = $datepicker.offsetWidth || 260;
    const pickerHeight = $datepicker.offsetHeight || 290;

    const spaceBelow = viewportHeight - rect.bottom - POPUP_GAP - VIEWPORT_EDGE;
    const spaceAbove = rect.top - POPUP_GAP - VIEWPORT_EDGE;
    const placeAbove = pickerHeight > spaceBelow && spaceAbove > spaceBelow;

    const rawTop = placeAbove
      ? rect.top - pickerHeight - POPUP_GAP
      : rect.bottom + POPUP_GAP;
    const top = Math.max(
      VIEWPORT_EDGE,
      Math.min(rawTop, viewportHeight - pickerHeight - VIEWPORT_EDGE)
    );
    const left = Math.max(
      VIEWPORT_EDGE,
      Math.min(rect.left, viewportWidth - pickerWidth - VIEWPORT_EDGE)
    );

    $datepicker.style.position = "fixed";
    $datepicker.style.top = `${Math.round(top)}px`;
    $datepicker.style.left = `${Math.round(left)}px`;
    $datepicker.style.zIndex = "1100";

    $datepicker.classList.remove(
      "-top-left-",
      "-bottom-left-",
      "-top-center-",
      "-bottom-center-",
      "-top-right-",
      "-bottom-right-"
    );
    $datepicker.classList.add(placeAbove ? "-top-left-" : "-bottom-left-");

    if ($pointer) {
      const pointerLeft = Math.max(
        14,
        Math.min(rect.left - left + 20, pickerWidth - 14)
      );
      $pointer.style.left = `${Math.round(pointerLeft)}px`;
      $pointer.style.right = "auto";
    }
  };

  updatePosition();

  window.addEventListener("resize", updatePosition);
  document.addEventListener("scroll", updatePosition, true);

  return () => {
    window.removeEventListener("resize", updatePosition);
    document.removeEventListener("scroll", updatePosition, true);
    done();
  };
};

/**
 * Reusable themed Air Datepicker wrapped in the app's `FloatingField` design.
 * Uses fixed viewport positioning so it renders cleanly inside modals and scrolls,
 * and captures Escape while open so it closes only the calendar popup.
 */
export default function DatePickerField({
  id,
  label,
  value,
  onChange,
  placeholder = "YYYY-MM-DD",
  helper,
  error,
  valid,
  required,
  disabled,
  autoComplete,
  view = "days",
  minDate,
  maxDate,
  buttons,
  className = "",
}: DatePickerFieldProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const pickerRef = useRef<AirDatepicker<HTMLInputElement> | null>(null);
  const onChangeRef = useRef(onChange);
  const [open, setOpen] = useState(false);

  onChangeRef.current = onChange;

  useEffect(() => {
    const input = wrapperRef.current?.querySelector("input");
    if (!input) return;

    const initialDate = parseIsoDateLocal(value);
    const picker = new AirDatepicker(input, {
      classes: "susl-datepicker",
      locale: localeEn,
      dateFormat: "yyyy-MM-dd",
      view,
      minDate,
      maxDate,
      buttons,
      selectedDates: initialDate ? [initialDate] : undefined,
      autoClose: true,
      keyboardNav: true,
      position: positionFixedInViewport,
      onSelect({ formattedDate }) {
        const nextValue = typeof formattedDate === "string" ? formattedDate : "";
        onChangeRef.current(nextValue);
      },
      onShow() {
        setOpen(true);
      },
      onHide() {
        setOpen(false);
      },
    });

    pickerRef.current = picker;
    return () => {
      picker.destroy();
      pickerRef.current = null;
      setOpen(false);
    };
    // Initialize once per mount; option and value changes are synced below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep dynamic picker options in sync (keyed by primitive values to avoid churn)
  const didMountOptsRef = useRef(false);
  const buttonsKey = buttons?.join(",") ?? "";
  const minKey = minDate instanceof Date ? minDate.getTime() : (minDate ?? "");
  const maxKey = maxDate instanceof Date ? maxDate.getTime() : (maxDate ?? "");

  useEffect(() => {
    if (!didMountOptsRef.current) {
      didMountOptsRef.current = true;
      return;
    }
    const picker = pickerRef.current;
    if (!picker) return;
    picker.update({ view, minDate, maxDate, buttons }, { silent: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, minKey, maxKey, buttonsKey]);

  // Keep external controlled value in sync with Air Datepicker state
  useEffect(() => {
    const picker = pickerRef.current;
    if (!picker) return;

    const parsed = parseIsoDateLocal(value);
    const currentSelected = picker.selectedDates[0];
    const currentFormatted = currentSelected ? formatIsoDateLocal(currentSelected) : "";

    if (!parsed) {
      if (currentSelected) {
        picker.clear({ silent: true });
      }
      return;
    }

    if (currentFormatted !== value) {
      void picker.selectDate(parsed, { silent: true });
      picker.setViewDate(parsed);
    }
  }, [value]);

  // Hide calendar if the field becomes disabled
  useEffect(() => {
    if (disabled && pickerRef.current?.visible) {
      pickerRef.current.hide();
    }
  }, [disabled]);

  // Capture Escape while open so enclosing modals do not close at the same time
  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        pickerRef.current?.hide();
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [open]);

  const togglePicker = () => {
    if (disabled) return;
    const picker = pickerRef.current;
    if (!picker) return;
    if (picker.visible) {
      picker.hide();
    } else {
      picker.show();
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
            onClick={togglePicker}
            onMouseDown={(event) => event.preventDefault()}
            type="button"
          >
            <Icon name="calendar" size={16} />
          </button>
        }
        autoComplete={autoComplete}
        className={disabled ? "[&_input]:tabular-nums" : "[&_input]:cursor-pointer [&_input]:tabular-nums"}
        disabled={disabled}
        error={error}
        helper={helper}
        id={id}
        label={label}
        onChange={() => {}}
        placeholder={placeholder}
        readOnly
        required={required}
        type="text"
        valid={valid}
        value={value}
      />
    </div>
  );
}

export { DatePickerField };
