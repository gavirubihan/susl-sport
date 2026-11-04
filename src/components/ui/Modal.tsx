"use client";

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

export type ModalSize = "sm" | "md" | "lg" | "xl" | "full";

export type ModalProps = {
  isOpen?: boolean;
  onClose: () => void;
  children: ReactNode;
  size?: ModalSize;
  ariaLabelledBy?: string;
  className?: string;
  contentClassName?: string;
  showOverlay?: boolean;
};

const SIZE_MAX_WIDTH_PX: Record<ModalSize, number> = {
  sm: 448,
  md: 512,
  lg: 672,
  xl: 896,
  full: 1024,
};

type ViewportBox = {
  width: number;
  height: number;
  offsetLeft: number;
  offsetTop: number;
};

function readViewport(): ViewportBox {
  const vv = window.visualViewport;
  if (vv) {
    return {
      width: vv.width,
      height: vv.height,
      offsetLeft: vv.offsetLeft,
      offsetTop: vv.offsetTop,
    };
  }

  return {
    width: window.innerWidth,
    height: window.innerHeight,
    offsetLeft: 0,
    offsetTop: 0,
  };
}

export default function Modal({
  isOpen = true,
  onClose,
  children,
  size = "md",
  ariaLabelledBy,
  className = "",
  contentClassName = "",
}: ModalProps) {
  const [mounted, setMounted] = useState(false);
  const [viewport, setViewport] = useState<ViewportBox>({
    width: 0,
    height: 0,
    offsetLeft: 0,
    offsetTop: 0,
  });

  useEffect(() => {
    setMounted(true);
    setViewport(readViewport());
  }, []);

  useEffect(() => {
    if (!isOpen) return;

    const updateViewport = () => setViewport(readViewport());
    updateViewport();

    const vv = window.visualViewport;
    vv?.addEventListener("resize", updateViewport);
    vv?.addEventListener("scroll", updateViewport);
    window.addEventListener("resize", updateViewport);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    const html = document.documentElement;
    const main = document.querySelector("main");
    const previous = {
      bodyOverflow: document.body.style.overflow,
      htmlOverflow: html.style.overflow,
      bodyPaddingRight: document.body.style.paddingRight,
      mainOverflow: main instanceof HTMLElement ? main.style.overflow : "",
    };

    const scrollbarGap = window.innerWidth - html.clientWidth;
    document.body.style.overflow = "hidden";
    html.style.overflow = "hidden";
    if (scrollbarGap > 0) {
      document.body.style.paddingRight = `${scrollbarGap}px`;
    }
    if (main instanceof HTMLElement) {
      main.style.overflow = "hidden";
    }

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      vv?.removeEventListener("resize", updateViewport);
      vv?.removeEventListener("scroll", updateViewport);
      window.removeEventListener("resize", updateViewport);
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previous.bodyOverflow;
      html.style.overflow = previous.htmlOverflow;
      document.body.style.paddingRight = previous.bodyPaddingRight;
      if (main instanceof HTMLElement) {
        main.style.overflow = previous.mainOverflow;
      }
    };
  }, [isOpen, onClose]);

  if (!mounted || !isOpen || viewport.width === 0) return null;

  const panelWidth = Math.min(SIZE_MAX_WIDTH_PX[size], viewport.width - 32);
  const panelMaxHeight = Math.max(viewport.height - 32, 160);

  return createPortal(
    <div
      aria-labelledby={ariaLabelledBy}
      aria-modal="true"
      className={className}
      role="dialog"
      style={{
        position: "fixed",
        top: viewport.offsetTop,
        left: viewport.offsetLeft,
        width: viewport.width,
        height: viewport.height,
        zIndex: 9999,
        overscrollBehavior: "contain",
      }}
    >
      <button
        aria-label="Close dialog"
        type="button"
        onClick={onClose}
        style={{
          position: "absolute",
          inset: 0,
          border: "none",
          padding: 0,
          margin: 0,
          cursor: "default",
          background: "rgba(15, 23, 42, 0.6)",
          backdropFilter: "blur(2px)",
          WebkitBackdropFilter: "blur(2px)",
        }}
      />

      <div
        className={`overscroll-contain rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 sm:p-6 ${contentClassName}`}
        style={{
          position: "fixed",
          top: viewport.offsetTop + viewport.height / 2,
          left: viewport.offsetLeft + viewport.width / 2,
          transform: "translate(-50%, -50%)",
          width: panelWidth,
          maxHeight: panelMaxHeight,
          overflowX: "hidden",
          overflowY: "auto",
          zIndex: 1,
          boxSizing: "border-box",
        }}
        onClick={(event) => event.stopPropagation()}
        onMouseDown={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>,
    document.body
  );
}

export { Modal };
