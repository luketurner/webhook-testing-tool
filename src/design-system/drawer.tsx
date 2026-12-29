import { X } from "lucide-react";
import type { ReactNode } from "react";
import {
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay,
} from "react-aria-components";
import { IconButton } from "./icon-button";

export interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: ReactNode;
}

/** A wide right-hand panel for long reading, such as the manual. */
export function Drawer({ open, onOpenChange, title, children }: DrawerProps) {
  return (
    <ModalOverlay
      isOpen={open}
      onOpenChange={onOpenChange}
      isDismissable
      className="fixed inset-0 z-50 bg-paper/60"
    >
      <Modal className="fixed inset-y-0 right-0 flex w-[min(960px,100vw)] flex-col border-l border-ink bg-paper outline-none">
        <AriaDialog className="flex h-full min-h-0 flex-col outline-none">
          <header className="flex items-center justify-between border-b border-ink px-8 py-3">
            <Heading slot="title" className="text-sm font-semibold">
              {title}
            </Heading>
            <IconButton
              label="Close"
              icon={X}
              onPress={() => onOpenChange(false)}
            />
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
        </AriaDialog>
      </Modal>
    </ModalOverlay>
  );
}
