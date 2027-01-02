"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { createPortal } from "react-dom";
import Icon from "../icons/Icon";

export type DropdownSize = "xs" | "sm" | "md" | "lg";
export type DropdownVariant = "default" | "ghost" | "pill";
export type DropdownTone = "neutral" | "success" | "danger";

export interface DropdownOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export type DropdownProps = DropdownSingleProps | DropdownMultiProps;

type DropdownCommonProps = {
  /** Options rendered inside the listbox. Values must be unique. */
  options: DropdownOption[];
  /** Visible floating label. Provide this or `ariaLabel`/`ariaLabelledBy`. */
  label?: string;
  /** Accessible name when there is no visible `label`. */
  ariaLabel?: string;
  /** Id of an external visible element that labels the dropdown. */
  ariaLabelledBy?: string;
  /** Helper text rendered below the trigger. */
  helper?: string;
  /** Validation message. Also switches the trigger to its error state. */
  error?: string;
  /** Text shown when no option matches `value`. */
  placeholder?: string;
  /** Height and typography preset. Defaults to `md`. */
  size?: DropdownSize;
  /** Visual treatment of the trigger. Defaults to `default`. */
  variant?: DropdownVariant;
  /** Accent used by the `pill` variant. Defaults to `neutral`. */
  tone?: DropdownTone;
  /** Stretch the trigger and wrapper to the available width. */
  fullWidth?: boolean;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  name?: string;
  className?: string;
  containerClassName?: string;
  /** Message shown when `options` is empty. */
  emptyMessage?: string;
  /** Formats the trigger label for the selected option(s). */
  formatValue?: (selected: DropdownOption[]) => string;
};

export type DropdownSingleProps = DropdownCommonProps & {
  multiple?: false;
  /** Currently selected value. */
  value: string;
  /** Called with the selected option value. */
  onChange: (value: string) => void;
  values?: never;
  onValuesChange?: never;
};

export type DropdownMultiProps = DropdownCommonProps & {
  multiple: true;
  /** Currently selected values. */
  values: string[];
  /** Called with the next set of selected values. */
  onValuesChange: (values: string[]) => void;
  value?: never;
  onChange?: never;
};

const SIZE_CLASSES: Record<DropdownSize, string> = {
  xs: "h-7 sm:h-8 px-2.5 text-xs",
  sm: "h-9 px-3 text-xs sm:text-sm",
  md: "h-10 px-3 text-sm",
  lg: "h-10 sm:h-11 px-3 text-sm",
};

const FOCUS_CLASSES =
  "focus:outline-none focus-visible:border-slate-900 focus-visible:ring-2 focus-visible:ring-slate-900/12 dark:focus-visible:border-slate-200 dark:focus-visible:ring-slate-200/15";

const NOTCHED_FOCUS_CLASSES = "focus:outline-none";

const ERROR_CLASSES =
  "aria-[invalid=true]:border-red-500 aria-[invalid=true]:hover:border-red-500 aria-[invalid=true]:focus-visible:border-red-600 aria-[invalid=true]:focus-visible:ring-red-600/20 dark:aria-[invalid=true]:border-red-500 dark:aria-[invalid=true]:hover:border-red-500 dark:aria-[invalid=true]:focus-visible:border-red-400 dark:aria-[invalid=true]:focus-visible:ring-red-400/25";

const OPEN_RING_BASE =
  "aria-expanded:ring-2 aria-expanded:ring-slate-900/12 dark:aria-expanded:ring-slate-200/15";

const VARIANT_CLASSES: Record<Exclude<DropdownVariant, "pill">, string> = {
  default:
    "rounded-lg border border-slate-200 bg-white text-slate-900 shadow-xs hover:border-slate-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-600",
  ghost:
    "rounded-lg border border-transparent bg-transparent text-slate-900 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800",
};

const PILL_TONE_CLASSES: Record<DropdownTone, string> = {
  neutral:
    "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-slate-600",
  success:
    "border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-300 hover:bg-emerald-100/70 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:border-emerald-700",
  danger:
    "border-rose-200 bg-rose-50 text-rose-700 hover:border-rose-300 hover:bg-rose-100/70 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:border-rose-700",
};

const DISABLED_CLASSES =
  "disabled:cursor-not-allowed disabled:border-slate-200 disabled:bg-slate-50 disabled:text-slate-400 disabled:hover:border-slate-200 disabled:hover:bg-slate-50 dark:disabled:border-slate-800 dark:disabled:bg-slate-900/50 dark:disabled:text-slate-600 dark:disabled:hover:border-slate-800";

type MenuPosition = {
  left: number;
  width: number;
  maxHeight: number;
  top?: number;
  bottom?: number;
};

function firstEnabledIndex(options: DropdownOption[]) {
  return options.findIndex((option) => !option.disabled);
}

function lastEnabledIndex(options: DropdownOption[]) {
  for (let index = options.length - 1; index >= 0; index -= 1) {
    if (!options[index].disabled) return index;
  }
  return -1;
}

/**
 * Universal dropdown for the application.
 *
 * Single select:
 * `<Dropdown label="Faculty" value={faculty} onChange={setFaculty} options={options} />`
 *
 * Multi select:
 * `<Dropdown multiple values={selected} onValuesChange={setSelected} options={options} />`
 */
export default function Dropdown(props: DropdownProps) {
  const {
    options,
    label,
    ariaLabel,
    ariaLabelledBy,
    helper,
    error,
    placeholder = "Select an option",
    size = "md",
    variant = "default",
    tone = "neutral",
    fullWidth = false,
    disabled = false,
    required = false,
    id,
    name,
    className = "",
    containerClassName = "",
    emptyMessage = "No options available",
    formatValue,
  } = props;
  const isMultiple = props.multiple === true;
  const value = props.multiple ? "" : props.value;
  const values = props.multiple ? props.values : [];
  const onChange = props.multiple ? undefined : props.onChange;
  const onValuesChange = props.multiple ? props.onValuesChange : undefined;
  const generatedId = useId();
  const triggerId = id ?? `dropdown-${generatedId}`;
  const listId = `${triggerId}-listbox`;
  const labelId = `${triggerId}-label`;
  const valueId = `${triggerId}-value`;
  const messageId = `${triggerId}-message`;

  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [menuPosition, setMenuPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const typeahead = useRef<{ query: string; timer?: ReturnType<typeof setTimeout> }>({
    query: "",
  });

  const hasError = Boolean(error);
  const selectedValues = isMultiple ? values : value ? [value] : [];
  const selectedOptions = options.filter((option) => selectedValues.includes(option.value));
  const defaultLabel = isMultiple
    ? `${selectedOptions.length} selected`
    : (selectedOptions[0]?.label ?? placeholder);
  const displayLabel = selectedOptions.length
    ? (formatValue?.(selectedOptions) ?? defaultLabel)
    : placeholder;
  const showPlaceholder = selectedOptions.length === 0;

  const openAt = useCallback(() => {
    const selectedIndex = options.findIndex(
      (option) => selectedValues.includes(option.value) && !option.disabled,
    );
    const initialIndex = selectedIndex >= 0 ? selectedIndex : firstEnabledIndex(options);
    setMenuPosition(null);
    setActiveIndex(initialIndex);
    setOpen(true);
  }, [options, selectedValues]);

  const closeMenu = useCallback(() => {
    setOpen(false);
    setActiveIndex(-1);
    setMenuPosition(null);
  }, []);

  const commit = useCallback(
    (index: number) => {
      const option = options[index];
      if (!option || option.disabled) return;

      if (isMultiple) {
        if (!onValuesChange) return;
        const nextValues = selectedValues.includes(option.value)
          ? selectedValues.filter((selectedValue) => selectedValue !== option.value)
          : [...selectedValues, option.value];
        onValuesChange(nextValues);
        triggerRef.current?.focus({ preventScroll: true });
        return;
      }

      if (!onChange) return;
      if (option.value !== value) onChange(option.value);
      closeMenu();
      triggerRef.current?.focus({ preventScroll: true });
    },
    [closeMenu, isMultiple, onChange, onValuesChange, options, selectedValues, value],
  );

  const moveActive = useCallback(
    (direction: 1 | -1) => {
      const enabledIndexes = options.reduce<number[]>((indexes, option, index) => {
        if (!option.disabled) indexes.push(index);
        return indexes;
      }, []);
      if (!enabledIndexes.length) return;

      const currentPosition = enabledIndexes.indexOf(activeIndex);
      const nextPosition =
        currentPosition === -1
          ? direction === 1
            ? 0
            : enabledIndexes.length - 1
          : (currentPosition + direction + enabledIndexes.length) % enabledIndexes.length;
      setActiveIndex(enabledIndexes[nextPosition]);
    },
    [activeIndex, options],
  );

  const updateMenuPosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
    const viewportHeight = window.innerHeight;
    const edge = 8;
    const gap = 6;
    const width = Math.min(Math.max(rect.width, 176), viewportWidth - edge * 2);
    const left = Math.min(Math.max(rect.left, edge), viewportWidth - width - edge);
    const contentHeight = menuRef.current
      ? Math.min(menuRef.current.scrollHeight, 320)
      : 240;
    const spaceBelow = viewportHeight - rect.bottom - gap - edge;
    const spaceAbove = rect.top - gap - edge;
    const placeAbove = contentHeight > spaceBelow && spaceAbove > spaceBelow;
    const maxHeight = Math.max(120, Math.min(320, placeAbove ? spaceAbove : spaceBelow));

    setMenuPosition({
      left,
      width,
      maxHeight,
      top: placeAbove ? undefined : rect.bottom + gap,
      bottom: placeAbove ? viewportHeight - rect.top + gap : undefined,
    });
  }, []);

  useEffect(() => {
    if (!open) return;

    updateMenuPosition();

    const handleViewportChange = () => updateMenuPosition();
    window.addEventListener("resize", handleViewportChange);
    document.addEventListener("scroll", handleViewportChange, true);

    return () => {
      window.removeEventListener("resize", handleViewportChange);
      document.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [displayLabel, open, options.length, updateMenuPosition]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return;
      closeMenu();
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    return () => document.removeEventListener("pointerdown", handlePointerDown, true);
  }, [closeMenu, open]);

  useEffect(() => {
    if (!open || activeIndex < 0) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  useEffect(
    () => () => {
      if (typeahead.current.timer) clearTimeout(typeahead.current.timer);
    },
    [],
  );

  const handleTypeahead = (key: string) => {
    const state = typeahead.current;
    if (state.timer) clearTimeout(state.timer);
    state.query += key.toLowerCase();
    state.timer = setTimeout(() => {
      state.query = "";
    }, 600);

    const matchIndex = options.findIndex(
      (option) => !option.disabled && option.label.toLowerCase().startsWith(state.query),
    );

    if (matchIndex >= 0) {
      if (!open) setOpen(true);
      setActiveIndex(matchIndex);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        if (open) moveActive(1);
        else openAt();
        break;
      case "ArrowUp":
        event.preventDefault();
        if (open) moveActive(-1);
        else openAt();
        break;
      case "Home":
        if (open) {
          event.preventDefault();
          setActiveIndex(firstEnabledIndex(options));
        }
        break;
      case "End":
        if (open) {
          event.preventDefault();
          setActiveIndex(lastEnabledIndex(options));
        }
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        if (open) commit(activeIndex);
        else openAt();
        break;
      case "Escape":
        if (open) {
          event.preventDefault();
          event.stopPropagation();
          closeMenu();
        }
        break;
      case "Tab":
        if (open) closeMenu();
        break;
      default:
        if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          handleTypeahead(event.key);
        }
    }
  };

  const handleTriggerClick = () => {
    if (disabled) return;
    if (open) closeMenu();
    else openAt();
  };

  const triggerVariantClasses =
    variant === "pill"
      ? `rounded-full border ${PILL_TONE_CLASSES[tone]}`
      : VARIANT_CLASSES[variant];

  const useNotchedLabel = Boolean(label) && variant === "default";
  const openClasses = useNotchedLabel
    ? ""
    : hasError
      ? "aria-expanded:ring-2 aria-expanded:ring-red-600/20 dark:aria-expanded:ring-red-400/25"
      : variant === "pill"
        ? OPEN_RING_BASE
        : `${OPEN_RING_BASE} aria-expanded:border-slate-900 aria-expanded:hover:border-slate-900 dark:aria-expanded:border-slate-200 dark:aria-expanded:hover:border-slate-200`;

  const notchedButtonOverrides = useNotchedLabel
    ? "border-transparent hover:border-transparent focus-visible:border-transparent aria-expanded:border-transparent aria-expanded:hover:border-transparent aria-[invalid=true]:border-transparent aria-[invalid=true]:hover:border-transparent aria-[invalid=true]:focus-visible:border-transparent disabled:border-transparent disabled:hover:border-transparent dark:border-transparent dark:hover:border-transparent dark:focus-visible:border-transparent dark:aria-expanded:border-transparent dark:aria-expanded:hover:border-transparent dark:aria-[invalid=true]:border-transparent dark:aria-[invalid=true]:hover:border-transparent dark:aria-[invalid=true]:focus-visible:border-transparent dark:disabled:border-transparent dark:disabled:hover:border-transparent shadow-none"
    : "";

  return (
    <div
      className={`group relative ${fullWidth ? "w-full" : "inline-block"} ${containerClassName}`}
    >
      <div className="relative">
        <button
          aria-activedescendant={open && activeIndex >= 0 ? `${triggerId}-option-${activeIndex}` : undefined}
          aria-controls={open ? listId : undefined}
          aria-describedby={error || helper ? messageId : undefined}
          aria-expanded={open}
          aria-haspopup="listbox"
          aria-invalid={hasError || undefined}
          aria-label={
            !label && !ariaLabelledBy
              ? `${ariaLabel ?? "Select an option"}: ${displayLabel}`
              : undefined
          }
          aria-labelledby={
            label
              ? `${labelId} ${valueId}`
              : ariaLabelledBy
                ? `${ariaLabelledBy} ${valueId}`
                : undefined
          }
          aria-required={required || undefined}
          className={`inline-flex items-center justify-between gap-2 text-left transition-all duration-150 ${
            useNotchedLabel ? NOTCHED_FOCUS_CLASSES : `${FOCUS_CLASSES} ${ERROR_CLASSES}`
          } ${openClasses} ${
            variant === "pill"
              ? "font-semibold"
              : useNotchedLabel
                ? "font-normal"
                : "font-medium"
          } ${fullWidth ? "w-full" : ""} ${SIZE_CLASSES[size]} ${triggerVariantClasses} ${DISABLED_CLASSES} ${notchedButtonOverrides} ${
            disabled ? "cursor-not-allowed" : "cursor-pointer"
          } ${className}`}
          disabled={disabled}
          id={triggerId}
          onClick={handleTriggerClick}
          onKeyDown={handleKeyDown}
          ref={triggerRef}
          role="combobox"
          type="button"
        >
          <span
            className={`min-w-0 flex-1 truncate ${showPlaceholder ? "text-slate-400 dark:text-slate-500" : ""}`}
            id={valueId}
          >
            {displayLabel}
          </span>
          <Icon
            className={`shrink-0 transition-transform duration-150 ${
              variant === "pill" ? "opacity-70" : "text-slate-400 dark:text-slate-500"
            } ${open ? "-rotate-90" : "rotate-90"}`}
            name="chevron"
            size={size === "xs" ? 13 : 16}
          />
        </button>

        {useNotchedLabel && (
          <fieldset
            aria-hidden="true"
            className={`pointer-events-none absolute -top-[6px] right-0 bottom-0 left-0 m-0 min-w-0 rounded-lg border pl-[9px] pr-2 pb-0 pt-0 transition-colors duration-150 ${
              hasError
                ? open
                  ? "border-2 border-red-600 dark:border-red-500"
                  : "border-red-600 group-focus-within:border-2 dark:border-red-500"
                : open
                  ? "border-2 border-slate-900 dark:border-slate-200"
                  : disabled
                    ? "border-slate-200 dark:border-slate-800"
                    : "border-slate-200 group-hover:border-slate-300 group-focus-within:border-2 group-focus-within:border-slate-900 dark:border-slate-700 dark:group-hover:border-slate-600 dark:group-focus-within:border-slate-200"
            }`}
          >
            <legend className="invisible block h-[12px] max-w-full overflow-hidden whitespace-nowrap p-0 px-1 text-xs font-semibold leading-none">
              <span>
                {label}
                {required && <span className="ml-0.5">*</span>}
              </span>
            </legend>
          </fieldset>
        )}

        {label && (
          <label
            className={`pointer-events-none absolute z-10 px-1 text-xs font-semibold leading-none whitespace-nowrap transition-colors ${
              useNotchedLabel
                ? "-top-[6px] left-[10px] bg-transparent"
                : "-top-2.5 left-2.5 bg-transparent"
            } ${
              hasError
                ? "text-red-600 dark:text-red-400"
                : open
                  ? "text-slate-900 dark:text-white"
                  : "text-slate-600 group-focus-within:text-slate-900 dark:text-slate-300 dark:group-focus-within:text-white"
            }`}
            htmlFor={triggerId}
            id={labelId}
          >
            {label}
            {required && (
              <span aria-hidden="true" className="ml-0.5 text-red-600 dark:text-red-400">
                *
              </span>
            )}
          </label>
        )}
      </div>

      {name &&
        (isMultiple ? (
          values.map((selectedValue) => (
            <input key={selectedValue} name={name} type="hidden" value={selectedValue} />
          ))
        ) : (
          <input name={name} type="hidden" value={value} />
        ))}

      {(error || helper) && (
        <span
          className={`mt-1 block px-1 text-xs leading-snug ${
            hasError ? "text-red-600 dark:text-red-400" : "text-slate-500 dark:text-slate-400"
          }`}
          id={messageId}
        >
          {error || helper}
        </span>
      )}

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            aria-label={
              !label && !ariaLabelledBy ? (ariaLabel ?? "Select an option") : undefined
            }
            aria-labelledby={label ? labelId : ariaLabelledBy}
            aria-multiselectable={isMultiple || undefined}
            className="overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl shadow-slate-900/10 ring-1 ring-black/[0.02] dark:border-slate-700 dark:bg-slate-800 dark:shadow-black/40"
            id={listId}
            onMouseDown={(event) => event.preventDefault()}
            ref={menuRef}
            role="listbox"
            style={
              {
                position: "fixed",
                zIndex: 1100,
                visibility: menuPosition ? "visible" : "hidden",
                left: menuPosition?.left ?? 0,
                top: menuPosition?.top,
                bottom: menuPosition?.bottom,
                width: menuPosition?.width ?? 176,
                maxHeight: menuPosition?.maxHeight ?? 240,
              } satisfies CSSProperties
            }
          >
            {options.length ? (
              options.map((option, index) => {
                const isSelected = selectedValues.includes(option.value);
                const isActive = index === activeIndex;
                return (
                  <div
                    aria-disabled={option.disabled || undefined}
                    aria-selected={isSelected}
                    className={`flex w-full items-start justify-between gap-2 rounded-lg text-left transition-colors ${
                      size === "xs" || size === "sm"
                        ? "px-2.5 py-1.5 text-xs"
                        : "px-3 py-2 text-sm"
                    } ${
                      option.disabled
                        ? "cursor-not-allowed text-slate-300 dark:text-slate-600"
                        : isSelected
                          ? `cursor-pointer font-semibold text-primary-800 dark:text-primary-300 ${
                              isActive
                                ? "bg-primary-100/70 dark:bg-primary-900/50"
                                : "bg-primary-50 dark:bg-primary-950/50"
                            }`
                          : isActive
                            ? "cursor-pointer bg-slate-100 text-slate-900 dark:bg-slate-700/60 dark:text-white"
                            : "cursor-pointer text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-700/40"
                    }`}
                    id={`${triggerId}-option-${index}`}
                    key={`${option.value}-${index}`}
                    onClick={() => commit(index)}
                    onMouseEnter={() => {
                      if (!option.disabled) setActiveIndex(index);
                    }}
                    onMouseDown={(event) => event.preventDefault()}
                    ref={(node) => {
                      optionRefs.current[index] = node;
                    }}
                    role="option"
                  >
                    {isMultiple && (
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border transition-colors ${
                          isSelected
                            ? "border-primary-700 bg-primary-700 text-white dark:border-primary-500 dark:bg-primary-600"
                            : "border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-900"
                        }`}
                      >
                        {isSelected && <Icon name="check" size={10} />}
                      </span>
                    )}
                    <span className="min-w-0 flex-1">{option.label}</span>
                    {!isMultiple && isSelected && (
                      <Icon className="mt-0.5 shrink-0" name="check" size={14} />
                    )}
                  </div>
                );
              })
            ) : (
              <div className="px-3 py-2 text-xs text-slate-500 dark:text-slate-400">
                {emptyMessage}
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}

export { Dropdown };
