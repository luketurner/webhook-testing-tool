import { ActionIcon, Tooltip } from "@mantine/core";
import { forwardRef, type MouseEventHandler } from "react";
import { Link } from "react-router";
import type { Icon } from "./icons";

export interface IconButtonProps {
  /** Required: used as the accessible name and the tooltip. */
  label: string;
  icon: Icon;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  to?: string;
  href?: string;
  download?: boolean;
  disabled?: boolean;
  danger?: boolean;
  /** Bordered, for use beside form fields or on code blocks. */
  bordered?: boolean;
}

/** An icon-only button. Always named, always has a tooltip. */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton(
    {
      label,
      icon: IconComponent,
      onClick,
      to,
      href,
      download,
      disabled,
      danger,
      bordered,
      ...rest
    },
    ref,
  ) {
    const props = {
      "aria-label": label,
      disabled,
      variant: bordered ? "default" : "subtle",
      color: danger ? "red" : "gray",
      ...rest,
    };
    const icon = <IconComponent size={16} aria-hidden />;
    const button = to ? (
      <ActionIcon component={Link} to={to} {...props}>
        {icon}
      </ActionIcon>
    ) : href ? (
      <ActionIcon component="a" href={href} download={download} {...props}>
        {icon}
      </ActionIcon>
    ) : (
      <ActionIcon ref={ref} type="button" onClick={onClick} {...props}>
        {icon}
      </ActionIcon>
    );
    return <Tooltip label={label}>{button}</Tooltip>;
  },
);
