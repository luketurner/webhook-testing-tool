import type { ReactNode } from "react";
import { Switch as AriaSwitch } from "react-aria-components";
import { cn } from "./cn";

export interface SwitchProps {
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  /** Put the label before the switch and spread them apart. */
  labelPosition?: "start" | "end";
}

export function Switch({
  label,
  description,
  checked,
  onChange,
  disabled,
  labelPosition = "end",
}: SwitchProps) {
  return (
    <AriaSwitch
      isSelected={!!checked}
      onChange={onChange}
      isDisabled={disabled}
      className={cn(
        "group flex cursor-default items-start gap-3 text-sm disabled:opacity-50",
        labelPosition === "start" && "w-full flex-row-reverse justify-between",
      )}
    >
      <span
        aria-hidden
        className={cn(
          "mt-0.5 flex h-4 w-8 shrink-0 items-center border border-ink bg-paper p-px",
          "group-data-[selected]:bg-ink",
          "group-data-[focus-visible]:focus-ring",
        )}
      >
        <span className="size-3 bg-ink transition-transform group-data-[selected]:translate-x-4 group-data-[selected]:bg-mark" />
      </span>
      <span className="flex min-w-0 flex-col gap-0.5">
        <span>{label}</span>
        {description && (
          <span className="max-w-prose text-xs text-muted">{description}</span>
        )}
      </span>
    </AriaSwitch>
  );
}
