import {
  Dialog as BpDialog,
  DialogBody,
  DialogFooter,
} from "@blueprintjs/core";
import type { ReactNode } from "react";
import { dialogWidths, type DialogSize } from "./tokens";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  /** Buttons, right-aligned. */
  footer?: ReactNode;
  size?: DialogSize;
  children?: ReactNode;
}

export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  footer,
  size = "medium",
  children,
}: DialogProps) {
  return (
    <BpDialog
      isOpen={open}
      onClose={() => onOpenChange(false)}
      title={title}
      style={{ width: dialogWidths[size], maxWidth: "calc(100vw - 32px)" }}
    >
      <DialogBody>
        {description && <p className="mb-3 text-muted">{description}</p>}
        {children}
      </DialogBody>
      {footer && <DialogFooter actions={footer} />}
    </BpDialog>
  );
}
