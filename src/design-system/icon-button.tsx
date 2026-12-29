import { Tooltip } from "@blueprintjs/core";
import { Button, type ButtonKind } from "./button";
import type { IconName } from "./icon";
import type { To } from "react-router";

export interface IconButtonProps {
  /** Accessible name and tooltip. Required: the button has no text. */
  label: string;
  icon: IconName;
  variant?: ButtonKind;
  disabled?: boolean;
  active?: boolean;
  to?: To;
  href?: string;
  download?: boolean;
  onClick?: () => void;
}

export function IconButton({
  label,
  variant = "subtle",
  ...props
}: IconButtonProps) {
  return (
    <Tooltip content={label} placement="bottom" compact hoverOpenDelay={400}>
      <Button {...props} variant={variant} aria-label={label} />
    </Tooltip>
  );
}
