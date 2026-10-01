"use client";

import { useEffect, type ReactNode, type MouseEvent } from "react";

export type DrawerProps = {
  isOpen?: boolean;
  onClose: () => void;
  children: ReactNode;
  ariaLabelledBy?: string;
  className?: string;
  width?: string;
};

export default function Drawer({
  isOpen = true,
  onClose,
  children,
  ariaLabelledBy,
  className = "",
  width = "max-w-md",
}: DrawerProps) {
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

  const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) {
      onClose();
    }
  };

  return (
    <div
      aria-labelledby={ariaLabelledBy}
      aria-modal="true"
      className={`fixed inset-0 z-50 flex justify-end bg-slate-900/60 backdrop-blur-xs transition-opacity duration-200 ${className}`}
      onMouseDown={handleBackdropClick}
      role="dialog"
    >
      <aside
        className={`relative h-full w-full ${width} bg-white shadow-2xl border-l border-slate-200 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 flex flex-col overflow-y-auto animate-in slide-in-from-right duration-200`}
      >
        {children}
      </aside>
    </div>
  );
}

export { Drawer };
