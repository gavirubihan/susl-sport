"use client";

import { useId } from "react";
import Modal from "./Modal";
import Button from "./Button";
import Icon, { type IconName } from "../icons/Icon";

export type ConfirmDialogProps = {
  isOpen: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "danger" | "primary";
  icon?: IconName;
  loading?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

/**
 * Reusable confirmation modal for destructive or irreversible actions.
 * Auto-focuses the Cancel button so accidental Enter presses never delete data.
 */
export default function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "danger",
  icon,
  loading = false,
  onCancel,
  onConfirm,
}: ConfirmDialogProps) {
  const titleId = useId();
  const isDanger = tone === "danger";

  return (
    <Modal
      isOpen={isOpen}
      onClose={() => {
        if (!loading) onCancel();
      }}
      size="sm"
      ariaLabelledBy={titleId}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button
            data-autofocus
            disabled={loading}
            onClick={onCancel}
            size="sm"
            variant="ghost"
          >
            {cancelLabel}
          </Button>
          <Button
            disabled={loading}
            onClick={onConfirm}
            size="sm"
            variant={isDanger ? "danger" : "primary"}
          >
            {loading ? "Processing..." : confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="flex items-start gap-3.5 py-1">
        <span
          aria-hidden="true"
          className={`grid size-10 shrink-0 place-items-center rounded-xl ${
            isDanger
              ? "bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400"
              : "bg-primary-50 text-primary-700 dark:bg-primary-950/60 dark:text-primary-300"
          }`}
        >
          <Icon name={icon ?? (isDanger ? "trash" : "shield")} size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2
            id={titleId}
            className="text-lg font-bold text-slate-900 dark:text-slate-100"
          >
            {title}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {description}
          </p>
        </div>
      </div>
    </Modal>
  );
}

export { ConfirmDialog };
