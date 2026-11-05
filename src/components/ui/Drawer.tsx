"use client";

import { type ReactNode } from "react";
import Modal, { type ModalSize } from "./Modal";

export type DrawerProps = {
  isOpen?: boolean;
  onClose: () => void;
  children: ReactNode;
  ariaLabelledBy?: string;
  className?: string;
  width?: string;
  size?: ModalSize;
};

/**
 * Drawer component - refactored to render as a popup modal
 * for design consistency across all dashboards and modals.
 */
export default function Drawer({
  isOpen = true,
  onClose,
  children,
  ariaLabelledBy,
  className = "",
  size = "md",
}: DrawerProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      ariaLabelledBy={ariaLabelledBy}
      className={className}
      size={size}
    >
      {children}
    </Modal>
  );
}

export { Drawer };
