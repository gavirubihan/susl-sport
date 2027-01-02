"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type AnimationEvent as ReactAnimationEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

export type ModalSize = "sm" | "md" | "lg" | "xl" | "full";
type SheetPhase = "entering" | "idle" | "dragging" | "snapping" | "dismissing";
type DragSource = "grabber" | "header" | "body";

type DragState = {
  active: boolean;
  engaged: boolean;
  source: DragSource | null;
  pointerId: number | null;
  startX: number;
  startY: number;
  lastY: number;
  lastTime: number;
  velocityY: number;
  offset: number;
};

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

const MOBILE_MEDIA_QUERY = "(max-width: 639px)";
const HEADER_SWIPE_IGNORE_SELECTOR =
  'button, a, input, select, textarea, label, [role="button"], [contenteditable="true"], [data-no-swipe]';
const BODY_SWIPE_IGNORE_SELECTOR =
  'input, textarea, select, [role="listbox"], [contenteditable="true"], [data-no-swipe]';

const INITIAL_DRAG_STATE: DragState = {
  active: false,
  engaged: false,
  source: null,
  pointerId: null,
  startX: 0,
  startY: 0,
  lastY: 0,
  lastTime: 0,
  velocityY: 0,
  offset: 0,
};

function isMobileViewport(): boolean {
  return typeof window !== "undefined" && window.matchMedia(MOBILE_MEDIA_QUERY).matches;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function hasScrolledAncestor(target: EventTarget | null, boundary: HTMLElement): boolean {
  let node = target instanceof HTMLElement ? target : null;
  while (node && node !== boundary) {
    if (node.scrollTop > 1 && node.scrollHeight > node.clientHeight + 1) {
      const overflowY = window.getComputedStyle(node).overflowY;
      if (overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay") {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}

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
  const [sheetPhase, setSheetPhase] = useState<SheetPhase>("entering");
  const [vvHeight, setVvHeight] = useState<number | null>(null);
  const [vvTop, setVvTop] = useState<number>(0);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const scrollBodyRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const isOpenRef = useRef(isOpen);
  isOpenRef.current = isOpen;
  const isClosingRef = useRef(isClosing);
  isClosingRef.current = isClosing;
  const sheetPhaseRef = useRef<SheetPhase>(sheetPhase);
  sheetPhaseRef.current = sheetPhase;

  const snapTimerRef = useRef<number | null>(null);
  const dismissGuardTimerRef = useRef<number | null>(null);
  const enterTimerRef = useRef<number | null>(null);
  const dragRef = useRef<DragState>({ ...INITIAL_DRAG_STATE });
  const headerListenersCleanupRef = useRef<(() => void) | null>(null);

  const hasStructuredSlots = Boolean(header || footer);

  const clearGestureTimers = useCallback(() => {
    if (snapTimerRef.current !== null) {
      window.clearTimeout(snapTimerRef.current);
      snapTimerRef.current = null;
    }
    if (dismissGuardTimerRef.current !== null) {
      window.clearTimeout(dismissGuardTimerRef.current);
      dismissGuardTimerRef.current = null;
    }
  }, []);

  const clearEnterTimer = useCallback(() => {
    if (enterTimerRef.current !== null) {
      window.clearTimeout(enterTimerRef.current);
      enterTimerRef.current = null;
    }
  }, []);

  const clearInlineSheetStyles = useCallback(() => {
    const panel = panelRef.current;
    if (panel) {
      panel.style.transform = "";
      panel.style.transition = "";
      panel.style.willChange = "";
      panel.style.animation = "";
    }
    const backdrop = backdropRef.current;
    if (backdrop) {
      backdrop.style.opacity = "";
      backdrop.style.transition = "";
    }
  }, []);

  const detachHeaderListeners = useCallback(() => {
    if (headerListenersCleanupRef.current) {
      headerListenersCleanupRef.current();
      headerListenersCleanupRef.current = null;
    }
  }, []);

  const resetDragState = useCallback(() => {
    detachHeaderListeners();
    dragRef.current = { ...INITIAL_DRAG_STATE };
  }, [detachHeaderListeners]);

  const applyDragVisuals = useCallback((rawOffset: number) => {
    const offset = Math.max(0, rawOffset);
    dragRef.current.offset = offset;

    const panel = panelRef.current;
    if (panel) {
      panel.style.animation = "none";
      panel.style.transition = "none";
      panel.style.willChange = "transform";
      panel.style.transform = `translate3d(0, ${offset}px, 0)`;
    }

    const backdrop = backdropRef.current;
    if (backdrop) {
      const panelHeight = Math.max(260, panel?.offsetHeight ?? 400);
      const progress = Math.min(1, offset / panelHeight);
      const opacity = Math.max(0.08, 1 - progress * 0.85);
      backdrop.style.animation = "none";
      backdrop.style.transition = "none";
      backdrop.style.opacity = String(opacity);
    }
  }, []);

  const animateSnapBack = useCallback(() => {
    clearGestureTimers();
    const panel = panelRef.current;
    const backdrop = backdropRef.current;

    if (prefersReducedMotion() || !panel) {
      clearInlineSheetStyles();
      sheetPhaseRef.current = "idle";
      setSheetPhase("idle");
      return;
    }

    sheetPhaseRef.current = "snapping";
    setSheetPhase("snapping");

    panel.style.animation = "none";
    panel.style.willChange = "transform";
    panel.style.transition = "transform 240ms cubic-bezier(0.22, 1, 0.36, 1)";
    panel.style.transform = "translate3d(0, 0px, 0)";

    if (backdrop) {
      backdrop.style.animation = "none";
      backdrop.style.transition = "opacity 220ms ease-out";
      backdrop.style.opacity = "1";
    }

    snapTimerRef.current = window.setTimeout(() => {
      snapTimerRef.current = null;
      clearInlineSheetStyles();
      sheetPhaseRef.current = "idle";
      setSheetPhase("idle");
    }, 250);
  }, [clearGestureTimers, clearInlineSheetStyles]);

  const animateSwipeDismiss = useCallback(
    (currentOffset: number) => {
      clearGestureTimers();
      clearEnterTimer();
      sheetPhaseRef.current = "dismissing";
      setSheetPhase("dismissing");

      const panel = panelRef.current;
      const backdrop = backdropRef.current;
      const reduced = prefersReducedMotion();

      if (panel) {
        const panelHeight = Math.max(260, panel.offsetHeight);
        const remainingRatio = Math.max(0, 1 - currentOffset / panelHeight);
        const duration = reduced ? 0 : Math.min(210, Math.max(120, Math.round(remainingRatio * 220)));

        panel.style.animation = "none";
        panel.style.willChange = "transform";
        panel.style.transition = duration
          ? `transform ${duration}ms cubic-bezier(0.32, 0.72, 0, 1)`
          : "none";
        panel.style.transform = "translate3d(0, 100%, 0)";

        if (backdrop) {
          backdrop.style.animation = "none";
          backdrop.style.transition = duration ? `opacity ${duration}ms ease-out` : "none";
          backdrop.style.opacity = "0";
        }
      }

      onCloseRef.current();

      // Guard against parents that ignore close requests (e.g. while loading/saving)
      dismissGuardTimerRef.current = window.setTimeout(() => {
        dismissGuardTimerRef.current = null;
        if (isOpenRef.current) {
          animateSnapBack();
        }
      }, 80);
    },
    [animateSnapBack, clearEnterTimer, clearGestureTimers]
  );

  const finishDrag = useCallback(
    (cancelled = false) => {
      const drag = dragRef.current;
      if (!drag.active) return;

      const wasEngaged = drag.engaged;
      const offset = drag.offset;
      const lastTime = drag.lastTime;
      const velocityY = drag.velocityY;

      resetDragState();

      if (!wasEngaged) return;

      if (cancelled || offset <= 0) {
        if (offset > 0) {
          animateSnapBack();
        } else {
          clearInlineSheetStyles();
          sheetPhaseRef.current = "idle";
          setSheetPhase("idle");
        }
        return;
      }

      const effectiveVelocity = performance.now() - lastTime > 100 ? 0 : velocityY;
      const panelHeight = Math.max(260, panelRef.current?.offsetHeight ?? 400);
      const distanceThreshold = Math.min(120, Math.max(72, panelHeight * 0.25));
      const shouldDismiss =
        effectiveVelocity > -0.35 &&
        (offset >= distanceThreshold || (effectiveVelocity >= 0.45 && offset >= 28));

      if (shouldDismiss) {
        animateSwipeDismiss(offset);
      } else {
        animateSnapBack();
      }
    },
    [animateSnapBack, animateSwipeDismiss, clearInlineSheetStyles, resetDragState]
  );

  const updateDragPosition = useCallback(
    (clientY: number) => {
      const drag = dragRef.current;
      const now = performance.now();
      const dt = now - drag.lastTime;
      if (dt > 0) {
        const instantVelocity = (clientY - drag.lastY) / dt;
        drag.velocityY = drag.velocityY * 0.3 + instantVelocity * 0.7;
        drag.lastY = clientY;
        drag.lastTime = now;
      }
      applyDragVisuals(Math.max(0, clientY - drag.startY));
    },
    [applyDragVisuals]
  );

  const engageDrag = useCallback(
    (clientY: number) => {
      clearGestureTimers();
      clearEnterTimer();
      const now = performance.now();
      const drag = dragRef.current;
      drag.engaged = true;
      drag.startY = clientY;
      drag.lastY = clientY;
      drag.lastTime = now;
      drag.velocityY = 0;
      drag.offset = 0;
      sheetPhaseRef.current = "dragging";
      setSheetPhase("dragging");
      applyDragVisuals(0);
    },
    [applyDragVisuals, clearEnterTimer, clearGestureTimers]
  );

  useEffect(() => {
    setMounted(true);
    return () => {
      clearGestureTimers();
      clearEnterTimer();
      detachHeaderListeners();
    };
  }, [clearEnterTimer, clearGestureTimers, detachHeaderListeners]);

  useEffect(() => {
    if (isOpen) {
      clearGestureTimers();
      clearEnterTimer();
      clearInlineSheetStyles();
      resetDragState();
      setShouldRender(true);
      setIsClosing(false);
      sheetPhaseRef.current = "entering";
      setSheetPhase("entering");
      enterTimerRef.current = window.setTimeout(() => {
        enterTimerRef.current = null;
        setSheetPhase((prev) => (prev === "entering" ? "idle" : prev));
      }, 300);
    } else if (shouldRender) {
      if (dismissGuardTimerRef.current !== null) {
        window.clearTimeout(dismissGuardTimerRef.current);
        dismissGuardTimerRef.current = null;
      }
      clearEnterTimer();
      detachHeaderListeners();
      setIsClosing(true);
      const timer = window.setTimeout(() => {
        clearGestureTimers();
        clearInlineSheetStyles();
        resetDragState();
        setShouldRender(false);
        setIsClosing(false);
        sheetPhaseRef.current = "entering";
        setSheetPhase("entering");
      }, 190);
      return () => window.clearTimeout(timer);
    }
  }, [
    isOpen,
    shouldRender,
    clearEnterTimer,
    clearGestureTimers,
    clearInlineSheetStyles,
    detachHeaderListeners,
    resetDragState,
  ]);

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

      if (
        !isMobileViewport() &&
        (dragRef.current.active ||
          sheetPhaseRef.current === "dragging" ||
          sheetPhaseRef.current === "snapping")
      ) {
        clearGestureTimers();
        resetDragState();
        clearInlineSheetStyles();
        sheetPhaseRef.current = "idle";
        setSheetPhase("idle");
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
      if (event.key === "Escape" && !isClosingRef.current) {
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
  }, [shouldRender, clearGestureTimers, clearInlineSheetStyles, resetDragState]);

  // Body top-edge pull-down gesture (native touch events with passive: false on touchmove)
  useEffect(() => {
    if (!shouldRender) return;
    const scrollEl = scrollBodyRef.current;
    if (!scrollEl) return;

    const handleTouchStart = (event: TouchEvent) => {
      if (
        !isMobileViewport() ||
        isClosingRef.current ||
        sheetPhaseRef.current === "dismissing" ||
        dragRef.current.active
      ) {
        return;
      }
      if (event.touches.length !== 1) return;
      if (scrollEl.scrollTop > 1) return;

      const target = event.target instanceof HTMLElement ? event.target : null;
      if (target?.closest(BODY_SWIPE_IGNORE_SELECTOR)) return;
      if (hasScrolledAncestor(target, scrollEl)) return;

      const touch = event.touches[0];
      const now = performance.now();
      dragRef.current = {
        active: true,
        engaged: false,
        source: "body",
        pointerId: null,
        startX: touch.clientX,
        startY: touch.clientY,
        lastY: touch.clientY,
        lastTime: now,
        velocityY: 0,
        offset: 0,
      };
    };

    const handleTouchMove = (event: TouchEvent) => {
      const drag = dragRef.current;
      if (!drag.active || drag.source !== "body") return;

      if (event.touches.length !== 1) {
        finishDrag(true);
        return;
      }

      const touch = event.touches[0];
      if (!drag.engaged) {
        const dx = touch.clientX - drag.startX;
        const dy = touch.clientY - drag.startY;

        if (dy > 8 && dy > Math.abs(dx) * 1.15 && scrollEl.scrollTop <= 1) {
          if (event.cancelable) event.preventDefault();
          engageDrag(touch.clientY);
        } else if (Math.abs(dx) > 8 || dy < -6 || scrollEl.scrollTop > 1) {
          dragRef.current = { ...INITIAL_DRAG_STATE };
        }
        return;
      }

      if (event.cancelable) event.preventDefault();
      updateDragPosition(touch.clientY);
    };

    const handleTouchEnd = () => {
      const drag = dragRef.current;
      if (!drag.active || drag.source !== "body") return;
      finishDrag(false);
    };

    const handleTouchCancel = () => {
      const drag = dragRef.current;
      if (!drag.active || drag.source !== "body") return;
      finishDrag(true);
    };

    scrollEl.addEventListener("touchstart", handleTouchStart, { passive: true });
    scrollEl.addEventListener("touchmove", handleTouchMove, { passive: false });
    scrollEl.addEventListener("touchend", handleTouchEnd, { passive: true });
    scrollEl.addEventListener("touchcancel", handleTouchCancel, { passive: true });

    return () => {
      scrollEl.removeEventListener("touchstart", handleTouchStart);
      scrollEl.removeEventListener("touchmove", handleTouchMove);
      scrollEl.removeEventListener("touchend", handleTouchEnd);
      scrollEl.removeEventListener("touchcancel", handleTouchCancel);
    };
  }, [shouldRender, hasStructuredSlots, engageDrag, finishDrag, updateDragPosition]);

  const handleGrabberPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (
      !isMobileViewport() ||
      !event.isPrimary ||
      (event.pointerType === "mouse" && event.button !== 0) ||
      isClosingRef.current ||
      sheetPhaseRef.current === "dismissing"
    ) {
      return;
    }

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported for this event source
    }

    resetDragState();
    dragRef.current = {
      active: true,
      engaged: true,
      source: "grabber",
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastY: event.clientY,
      lastTime: performance.now(),
      velocityY: 0,
      offset: 0,
    };
    engageDrag(event.clientY);
  };

  const handleGrabberPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.source !== "grabber" || drag.pointerId !== event.pointerId) return;
    updateDragPosition(event.clientY);
  };

  const handleGrabberPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.source !== "grabber" || drag.pointerId !== event.pointerId) return;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Ignore if capture was already released
    }
    finishDrag(false);
  };

  const handleGrabberPointerCancel = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag.active || drag.source !== "grabber" || drag.pointerId !== event.pointerId) return;
    finishDrag(true);
  };

  const handleHeaderPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (
      !isMobileViewport() ||
      !event.isPrimary ||
      (event.pointerType === "mouse" && event.button !== 0) ||
      isClosingRef.current ||
      sheetPhaseRef.current === "dismissing" ||
      dragRef.current.active
    ) {
      return;
    }

    const target = event.target instanceof Node ? event.target : null;
    if (!target || !panelRef.current?.contains(target)) return;
    if (target instanceof HTMLElement && target.closest(HEADER_SWIPE_IGNORE_SELECTOR)) return;

    resetDragState();
    const pointerId = event.pointerId;
    dragRef.current = {
      active: true,
      engaged: false,
      source: "header",
      pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastY: event.clientY,
      lastTime: performance.now(),
      velocityY: 0,
      offset: 0,
    };

    const handleWindowPointerMove = (moveEvent: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag.active || drag.source !== "header" || drag.pointerId !== moveEvent.pointerId) {
        return;
      }

      if (!drag.engaged) {
        const dx = moveEvent.clientX - drag.startX;
        const dy = moveEvent.clientY - drag.startY;
        if (dy > 6 && dy > Math.abs(dx) * 1.15) {
          engageDrag(moveEvent.clientY);
        } else if (Math.abs(dx) > 6 || dy < -6) {
          resetDragState();
        }
        return;
      }

      updateDragPosition(moveEvent.clientY);
    };

    const handleWindowPointerUp = (upEvent: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag.active || drag.source !== "header" || drag.pointerId !== upEvent.pointerId) {
        return;
      }
      finishDrag(false);
    };

    const handleWindowPointerCancel = (cancelEvent: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag.active || drag.source !== "header" || drag.pointerId !== cancelEvent.pointerId) {
        return;
      }
      finishDrag(true);
    };

    window.addEventListener("pointermove", handleWindowPointerMove);
    window.addEventListener("pointerup", handleWindowPointerUp);
    window.addEventListener("pointercancel", handleWindowPointerCancel);

    headerListenersCleanupRef.current = () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", handleWindowPointerUp);
      window.removeEventListener("pointercancel", handleWindowPointerCancel);
    };
  };

  const handlePanelAnimationEnd = (event: ReactAnimationEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    if (sheetPhaseRef.current === "entering") {
      clearEnterTimer();
      sheetPhaseRef.current = "idle";
      setSheetPhase("idle");
    }
  };

  if (!mounted || !shouldRender) return null;

  const backdropAnimClass =
    sheetPhase === "dismissing"
      ? ""
      : isClosing
        ? "animate-modal-backdrop-out"
        : sheetPhase === "entering"
          ? "animate-modal-backdrop-in"
          : "";

  const panelAnimClass =
    sheetPhase === "dismissing"
      ? ""
      : isClosing
        ? "animate-modal-content-out"
        : sheetPhase === "entering"
          ? "animate-modal-content-in"
          : "";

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
          ref={backdropRef}
          aria-hidden="true"
          className={`fixed inset-0 bg-slate-950/60 backdrop-blur-xs ${backdropAnimClass}`}
          onClick={() => {
            if (!isClosing && sheetPhase !== "dismissing") onClose();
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
        } ${panelAnimClass} ${contentClassName}`}
        style={{
          maxHeight: vvHeight ? `${Math.max(200, Math.round(vvHeight * 0.92))}px` : "92dvh",
        }}
        onAnimationEnd={handlePanelAnimationEnd}
        onClick={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {/* Interactive bottom-sheet swipe grabber handle on mobile */}
        <div
          aria-hidden="true"
          className="flex w-full shrink-0 cursor-grab touch-none select-none items-center justify-center pb-2 pt-3 active:cursor-grabbing sm:hidden"
          onPointerDown={handleGrabberPointerDown}
          onPointerMove={handleGrabberPointerMove}
          onPointerUp={handleGrabberPointerUp}
          onPointerCancel={handleGrabberPointerCancel}
        >
          <span
            className={`h-1.5 w-11 rounded-full transition-colors ${
              sheetPhase === "dragging"
                ? "bg-slate-400 dark:bg-slate-500"
                : "bg-slate-300/90 dark:bg-slate-600/90"
            }`}
          />
        </div>

        {hasStructuredSlots ? (
          <>
            {header && (
              <div
                className="shrink-0 touch-none border-b border-slate-100 px-5 pb-4 pt-1.5 sm:touch-auto sm:px-6 sm:pt-5 dark:border-slate-800"
                onPointerDown={handleHeaderPointerDown}
              >
                {header}
              </div>
            )}
            <div
              ref={scrollBodyRef}
              className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6"
            >
              {children}
            </div>
            {footer && (
              <div className="shrink-0 border-t border-slate-100 bg-white px-5 pb-[max(0.875rem,env(safe-area-inset-bottom))] pt-3 sm:px-6 sm:pb-4 dark:border-slate-800 dark:bg-slate-900">
                {footer}
              </div>
            )}
          </>
        ) : (
          <div
            ref={scrollBodyRef}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2 sm:p-6"
          >
            {children}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export { Modal };
