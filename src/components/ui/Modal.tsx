"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type ModalSize = "sm" | "md" | "lg" | "xl" | "full";

export type ModalProps = {
  isOpen?: boolean;
  onClose: () => void;
  children: ReactNode;
  header?: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
  ariaLabelledBy?: string;
  className?: string;
  contentClassName?: string;
  showOverlay?: boolean;
};

const SIZE_MAX_WIDTH_CLASS: Record<ModalSize, string> = {
  sm: "sm:max-w-md",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
  full: "sm:max-w-5xl",
};

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

// Track nested/sequential open modals so body scroll & app-root inert are restored cleanly
let openModalCount = 0;

function lockBackground() {
  if (openModalCount === 0) {
    const html = document.documentElement;
    const scrollbarGap = window.innerWidth - html.clientWidth;
    document.body.dataset.prevOverflow = document.body.style.overflow;
    document.body.dataset.prevPaddingRight = document.body.style.paddingRight;
    document.body.style.overflow = "hidden";
    if (scrollbarGap > 0) {
      document.body.style.paddingRight = `${scrollbarGap}px`;
    }
    const appRoot = document.getElementById("app-root");
    if (appRoot) {
      appRoot.setAttribute("inert", "");
    }
  }
  openModalCount += 1;
}

function unlockBackground() {
  openModalCount = Math.max(0, openModalCount - 1);
  if (openModalCount === 0) {
    document.body.style.overflow = document.body.dataset.prevOverflow ?? "";
    document.body.style.paddingRight = document.body.dataset.prevPaddingRight ?? "";
    delete document.body.dataset.prevOverflow;
    delete document.body.dataset.prevPaddingRight;
    const appRoot = document.getElementById("app-root");
    if (appRoot) {
      appRoot.removeAttribute("inert");
    }
  }
}

export default function Modal({
  isOpen = true,
  onClose,
  children,
  header,
  footer,
  size = "md",
  ariaLabelledBy,
  className = "",
  contentClassName = "",
  showOverlay = true,
}: ModalProps) {
  const [mounted, setMounted] = useState(false);
  const [shouldRender, setShouldRender] = useState(isOpen);
  const [isClosing, setIsClosing] = useState(false);
  const [vvHeight, setVvHeight] = useState<number | null>(null);
  const [vvTop, setVvTop] = useState<number>(0);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      setIsClosing(false);
    } else if (shouldRender) {
      setIsClosing(true);
      const timer = window.setTimeout(() => {
        setShouldRender(false);
        setIsClosing(false);
      }, 190);
      return () => window.clearTimeout(timer);
    }
  }, [isOpen, shouldRender]);

  // Background scroll lock, inert, visualViewport tracking, focus trap, focus restore & Escape
  useEffect(() => {
    if (!shouldRender) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    lockBackground();

    const updateViewport = () => {
      const vv = window.visualViewport;
      if (vv) {
        setVvHeight(vv.height);
        setVvTop(vv.offsetTop);
      } else {
        setVvHeight(window.innerHeight);
        setVvTop(0);
      }
    };
    updateViewport();

    const vv = window.visualViewport;
    vv?.addEventListener("resize", updateViewport);
    vv?.addEventListener("scroll", updateViewport);
    window.addEventListener("resize", updateViewport);

    // Move focus inside dialog on open
    const focusTimer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const autoFocusEl = panel.querySelector<HTMLElement>("[data-autofocus], [autofocus]");
      if (autoFocusEl) {
        autoFocusEl.focus({ preventScroll: true });
      } else {
        const firstFocusable = panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
        if (firstFocusable) {
          firstFocusable.focus({ preventScroll: true });
        } else {
          panel.focus({ preventScroll: true });
        }
      }
    }, 10);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isClosing) {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key === "Tab") {
        const panel = panelRef.current;
        if (!panel) return;
        const focusables = Array.from(
          panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((el) => el.offsetParent !== null);

        if (focusables.length === 0) {
          event.preventDefault();
          panel.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (event.shiftKey) {
          if (active === first || !panel.contains(active)) {
            event.preventDefault();
            last.focus();
          }
        } else if (active === last || !panel.contains(active)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      vv?.removeEventListener("resize", updateViewport);
      vv?.removeEventListener("scroll", updateViewport);
      window.removeEventListener("resize", updateViewport);
      window.removeEventListener("keydown", handleKeyDown);
      unlockBackground();
      previousFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, [shouldRender, isClosing]);

  if (!mounted || !shouldRender) return null;

  const hasStructuredSlots = Boolean(header || footer);

  return createPortal(
    <div
      className={`fixed inset-x-0 z-[1000] flex items-end justify-center sm:items-center sm:p-4 ${className}`}
      style={{
        top: vvTop,
        height: vvHeight ? `${vvHeight}px` : "100dvh",
        overscrollBehavior: "contain",
      }}
    >
      {/* Backdrop rendered outside role="dialog" so screen readers do not announce a stray button */}
      {showOverlay && (
        <div
          aria-hidden="true"
          className={`fixed inset-0 bg-slate-950/60 backdrop-blur-xs ${
            isClosing ? "animate-modal-backdrop-out" : "animate-modal-backdrop-in"
          }`}
          onClick={() => {
            if (!isClosing) onClose();
          }}
        />
      )}

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={ariaLabelledBy}
        tabIndex={-1}
        className={`relative z-10 flex w-full flex-col overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl focus:outline-none sm:rounded-2xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 ${
          SIZE_MAX_WIDTH_CLASS[size]
        } ${isClosing ? "animate-modal-content-out" : "animate-modal-content-in"} ${contentClassName}`}
        style={{
          maxHeight: vvHeight ? `${Math.max(200, Math.round(vvHeight * 0.92))}px` : "92dvh",
        }}
        onClick={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {/* Subtle bottom-sheet grabber indicator on mobile */}
        <div
          aria-hidden="true"
          className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-300/80 sm:hidden dark:bg-slate-700"
        />

        {hasStructuredSlots ? (
          <>
            {header && (
              <div className="shrink-0 border-b border-slate-100 px-5 pb-4 pt-3 sm:px-6 sm:pt-5 dark:border-slate-800">
                {header}
              </div>
            )}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
              {children}
            </div>
            {footer && (
              <div className="shrink-0 border-t border-slate-100 bg-white px-5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-4 dark:border-slate-800 dark:bg-slate-900">
                {footer}
              </div>
            )}
          </>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6">
            {children}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export { Modal };
