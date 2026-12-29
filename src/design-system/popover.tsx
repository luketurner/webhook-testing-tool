import type { ReactElement, ReactNode } from "react";
import {
  Dialog as AriaDialog,
  DialogTrigger,
  Popover as AriaPopover,
} from "react-aria-components";
import { cn } from "./cn";
import { tokens } from "./tokens";

/** Non-modal details anchored to a trigger button. */
export function Popover({
  trigger,
  label,
  children,
}: {
  trigger: ReactElement;
  label: string;
  children: ReactNode;
}) {
  return (
    <DialogTrigger>
      {trigger}
      <AriaPopover
        placement="bottom start"
        offset={6}
        className={cn(tokens.surface, "w-[400px] max-w-[90vw] overflow-auto")}
      >
        <AriaDialog aria-label={label} className="p-4 outline-none">
          {children}
        </AriaDialog>
      </AriaPopover>
    </DialogTrigger>
  );
}
