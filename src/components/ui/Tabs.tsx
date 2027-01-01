"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import Icon from "../icons/Icon";

export type TabItem = {
  id: string;
  label: string;
  badge?: number | string;
};

export type TabsProps = {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  ariaLabel: string;
  idPrefix: string;
  scrollable?: boolean;
  className?: string;
};

export function tabElementId(idPrefix: string, id: string) {
  return `${idPrefix}-tab-${id.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

export function tabPanelElementId(idPrefix: string, id: string) {
  return `${idPrefix}-panel-${id.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

/**
 * WAI-ARIA compliant tab strip with roving tabindex, ArrowLeft/ArrowRight/Home/End
 * keyboard navigation, and optional horizontal scroll fade with arrow buttons.
 */
export function Tabs({
  items,
  activeId,
  onChange,
  ariaLabel,
  idPrefix,
  scrollable = true,
  className = "",
}: TabsProps) {
  const listRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkScroll = useCallback(() => {
    const el = listRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 4);
  }, []);

  useEffect(() => {
    if (!scrollable) return;
    checkScroll();
    const el = listRef.current;
    if (!el) return;
    el.addEventListener("scroll", checkScroll, { passive: true });
    window.addEventListener("resize", checkScroll);
    return () => {
      el.removeEventListener("scroll", checkScroll);
      window.removeEventListener("resize", checkScroll);
    };
  }, [scrollable, checkScroll, items.length]);

  const scrollTabs = (dir: "left" | "right") => {
    listRef.current?.scrollBy({ left: dir === "left" ? -180 : 180, behavior: "smooth" });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!items.length) return;
    let nextIndex = -1;
    switch (event.key) {
      case "ArrowRight":
        nextIndex = (index + 1) % items.length;
        break;
      case "ArrowLeft":
        nextIndex = (index - 1 + items.length) % items.length;
        break;
      case "Home":
        nextIndex = 0;
        break;
      case "End":
        nextIndex = items.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextItem = items[nextIndex];
    onChange(nextItem.id);
    tabRefs.current[nextIndex]?.focus();
    tabRefs.current[nextIndex]?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
  };

  return (
    <div className={`relative ${className}`}>
      {scrollable && canScrollLeft && (
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 flex items-center bg-gradient-to-r from-white via-white/95 to-transparent pl-1 pr-6 dark:from-slate-900 dark:via-slate-900/95">
          <button
            type="button"
            onClick={() => scrollTabs("left")}
            aria-label="Scroll tabs left"
            className="pointer-events-auto hidden size-8 cursor-pointer place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 sm:grid dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <Icon name="chevron" size={14} className="rotate-180" />
          </button>
        </div>
      )}

      <div
        ref={listRef}
        role="tablist"
        aria-label={ariaLabel}
        className={`flex border-b border-slate-200 dark:border-slate-800 ${
          scrollable ? "no-scrollbar gap-2 overflow-x-auto scroll-smooth sm:gap-4" : "flex-wrap gap-2"
        }`}
      >
        {items.map((item, index) => {
          const isActive = item.id === activeId;
          return (
            <button
              key={item.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              id={tabElementId(idPrefix, item.id)}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={tabPanelElementId(idPrefix, item.id)}
              tabIndex={isActive ? 0 : -1}
              onClick={() => onChange(item.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-700/40 ${
                isActive
                  ? "border-primary-700 text-primary-700 dark:border-primary-400 dark:text-primary-400"
                  : "border-transparent text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              <span>{item.label}</span>
              {item.badge !== undefined && (
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold leading-none ${
                    isActive
                      ? "bg-primary-100 text-primary-800 dark:bg-primary-950 dark:text-primary-300"
                      : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {scrollable && canScrollRight && (
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex items-center bg-gradient-to-l from-white via-white/95 to-transparent pl-6 pr-1 dark:from-slate-900 dark:via-slate-900/95">
          <button
            type="button"
            onClick={() => scrollTabs("right")}
            aria-label="Scroll tabs right"
            className="pointer-events-auto hidden size-8 cursor-pointer place-items-center rounded-full border border-slate-200 bg-white text-slate-600 shadow-xs transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-700/40 sm:grid dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <Icon name="chevron" size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

export function TabPanel({
  id,
  idPrefix,
  active,
  children,
  className = "",
}: {
  id: string;
  idPrefix: string;
  active: boolean;
  children: ReactNode;
  className?: string;
}) {
  if (!active) return null;
  return (
    <div
      id={tabPanelElementId(idPrefix, id)}
      role="tabpanel"
      aria-labelledby={tabElementId(idPrefix, id)}
      tabIndex={0}
      className={`focus:outline-none ${className}`}
    >
      {children}
    </div>
  );
}

export default Tabs;
