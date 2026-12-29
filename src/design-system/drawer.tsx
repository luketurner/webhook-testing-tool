import { Drawer as MantineDrawer } from "@mantine/core";
import type { ReactNode } from "react";

interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title?: ReactNode;
  children: ReactNode;
}

/** A right-side panel (the manual). */
export function Drawer({ open, onOpenChange, title, children }: DrawerProps) {
  return (
    <MantineDrawer
      opened={open}
      onClose={() => onOpenChange(false)}
      title={title}
      position="right"
      size={880}
      padding="xl"
      closeButtonProps={{ "aria-label": "Close" }}
    >
      {children}
    </MantineDrawer>
  );
}
