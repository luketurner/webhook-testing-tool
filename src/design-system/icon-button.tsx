import { Button as AriaButton, Link as AriaLink } from "react-aria-components";
import { cn } from "./cn";
import type { Icon } from "./icon";
import { tokens } from "./tokens";
import { Tooltip } from "./tooltip";

export interface IconButtonProps {
  /** Required: the accessible name, also shown as the tooltip. */
  label: string;
  icon: Icon;
  onPress?: () => void;
  to?: string;
  disabled?: boolean;
  variant?: "subtle" | "secondary" | "danger";
  size?: "sm" | "md";
  type?: "button" | "submit";
}

export function IconButton({
  label,
  icon: IconComponent,
  onPress,
  to,
  disabled,
  variant = "subtle",
  size = "md",
  type = "button",
}: IconButtonProps) {
  const className = cn(
    "inline-flex shrink-0 cursor-default items-center justify-center text-ink",
    "hover:bg-mark pressed:bg-mark disabled:opacity-40 disabled:hover:bg-transparent",
    tokens.focus,
    size === "sm" ? "size-7" : "size-9",
    variant === "secondary" && "border border-ink bg-paper",
    variant === "danger" && "text-danger",
  );
  const icon = <IconComponent size={size === "sm" ? 14 : 16} aria-hidden />;

  return (
    <Tooltip content={label}>
      {to !== undefined ? (
        <AriaLink
          href={to}
          aria-label={label}
          className={className}
          isDisabled={disabled}
        >
          {icon}
        </AriaLink>
      ) : (
        <AriaButton
          type={type}
          aria-label={label}
          className={className}
          isDisabled={disabled}
          onPress={onPress}
        >
          {icon}
        </AriaButton>
      )}
    </Tooltip>
  );
}
