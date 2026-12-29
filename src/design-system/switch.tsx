import { Switch as BpSwitch } from "@blueprintjs/core";
import type { ReactNode } from "react";

interface SwitchProps {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  label: ReactNode;
  id?: string;
  disabled?: boolean;
  /** Indicator on the right, label on the left. */
  alignRight?: boolean;
}

export function Switch({
  checked,
  onCheckedChange,
  label,
  id,
  disabled,
  alignRight,
}: SwitchProps) {
  return (
    <BpSwitch
      id={id}
      checked={checked}
      onChange={(event) => onCheckedChange(event.currentTarget.checked)}
      labelElement={label}
      disabled={disabled}
      alignIndicator={alignRight ? "end" : "start"}
      className="m-0"
    />
  );
}
