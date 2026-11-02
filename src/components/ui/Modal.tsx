"use client";

import { useEffect, type ReactNode, type MouseEvent } from "react";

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

export default function Modal({
  isOpen = true,
  onClose,
  children,
  size = "md",
  ariaLabelledBy,
  className = "",
  contentClassName = "",
}: ModalProps) {
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const sizeClasses: Record<ModalSize, string> = {
    sm: "max-w-md",
    md: "max-w-lg",
    lg: "max-w-2xl",
    xl: "max-w-4xl",
    full: "max-w-5xl",
  };

  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      aria-labelledby={ariaLabelledBy}
      aria-modal="true"
      className={`fixed inset-0 z-50 flex items-center justify-center overflow-y-auto p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs transition-opacity duration-200 ${className}`}
      onMouseDown={handleBackdropClick}
      role="dialog"
    >
      <div
        className={`relative w-full max-h-[calc(100vh-2rem)] overflow-y-auto rounded-2xl bg-white p-4 sm:p-6 shadow-2xl border border-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 ${sizeClasses[size]} ${contentClassName}`}
      >
        {children}
      </div>
    </div>
  );
}

export { Modal };
