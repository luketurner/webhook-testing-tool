import { X } from "lucide-react";
import type { ReactNode } from "react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { cn } from "./cn";
import { IconButton } from "./icon-button";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  /** sm 480px, md 640px, lg 880px, xl 1120px wide. */
  size?: "sm" | "md" | "lg" | "xl";
  role?: "dialog" | "alertdialog";
  children?: ReactNode;
}

const widths = {
  sm: "w-[480px]",
  md: "w-[640px]",
  lg: "w-[880px]",
  xl: "w-[1120px]",
};

/**
 * Ledger dialogs are full-height panels on the right edge with a hard left
 * rule, over a flat white scrim.
 */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  footer,
  size = "md",
  role = "dialog",
  children,
}: DialogProps) {
  return (
    <ModalOverlay
      isOpen={open}
      onOpenChange={onOpenChange}
      isDismissable
      className="fixed inset-0 z-50 bg-paper/60"
    >
      <Modal
        className={cn(
          "fixed inset-y-0 right-0 flex max-w-full flex-col border-l border-ink bg-paper outline-none",
          widths[size],
        )}
      >
        <AriaDialog
          role={role}
          className="flex h-full min-h-0 flex-col outline-none"
        >
          <header className="flex items-start gap-4 border-b border-ink px-8 pt-6 pb-4">
            <div className="min-w-0 flex-1">
              <Heading
                slot="title"
                className="text-lg font-semibold wrap-anywhere"
              >
                {title}
              </Heading>
              {description && (
                <p className="mt-1 text-sm text-muted">{description}</p>
              )}
            </div>
            <IconButton
              label="Close"
              icon={X}
              onPress={() => onOpenChange(false)}
            />
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-8 py-6">
            {children}
          </div>
          {footer && (
            <footer className="flex justify-end gap-2 border-t border-ink px-8 py-4">
              {footer}
            </footer>
          )}
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
