import { Tooltip } from "@blueprintjs/core";
import type { Ref } from "react";
import { cx } from "./cx";
import { Icon, type IconName } from "./icon";

interface RailButtonProps {
  icon: IconName;
  /** Visible text under the icon. Also the accessible name unless `label` is set. */
  text: string;
  /** Full name when `text` is abbreviated. */
  label?: string;
  active?: boolean;
  onClick?: () => void;
  ref?: Ref<HTMLButtonElement>;
}

/** A button in the navigation rail: icon over a short label. */
export function RailButton({
  icon,
  text,
  label,
  active,
  onClick,
  ref,
  ...rest
}: RailButtonProps) {
  const button = (
    <button
      {...rest}
      ref={ref}
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active ? "page" : undefined}
      className={cx(
        "flex w-full flex-col items-center gap-1 border-l-2 px-1 py-2 text-[11px] leading-tight",
        active
          ? "border-accent bg-hover text-fg"
          : "border-transparent text-muted hover:bg-hover hover:text-fg",
      )}
    >
      <Icon icon={icon} size={16} />
      <span className="max-w-full truncate">{text}</span>
    </button>
  );
  if (!label || label === text) return button;
  return (
    <Tooltip content={label} placement="right" compact hoverOpenDelay={400}>
      {button}
    </Tooltip>
  );
}
