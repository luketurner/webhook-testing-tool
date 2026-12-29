import { Drawer as BpDrawer } from "@blueprintjs/core";
import type { ReactNode } from "react";

interface DrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  side?: "left" | "right";
  children: ReactNode;
}

export function Drawer({
  open,
  onOpenChange,
  title,
  side = "left",
  children,
}: DrawerProps) {
  return (
    <BpDrawer
      isOpen={open}
      onClose={() => onOpenChange(false)}
      title={title}
      position={side}
      size="min(960px, 90vw)"
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-8 py-6">{children}</div>
    </BpDrawer>
  );
}
