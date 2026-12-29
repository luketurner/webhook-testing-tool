import { Button as MantineButton } from "@mantine/core";
import type { MouseEventHandler, ReactNode } from "react";
import { Link } from "react-router";
import type { Icon } from "./icons";

export interface ButtonProps {
  /** "danger" for destructive buttons on a page; "danger-filled" to confirm one. */
  variant?: "primary" | "secondary" | "subtle" | "danger" | "danger-filled";
  size?: "xs" | "sm";
  icon?: Icon;
  /** Icon after the label (e.g. a menu chevron). */
  trailingIcon?: Icon;
  loading?: boolean;
  disabled?: boolean;
  /** Renders a react-router link. */
  to?: string;
  /** Renders a plain anchor (downloads, API URLs). */
  href?: string;
  download?: boolean;
  type?: "button" | "submit";
  fullWidth?: boolean;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  children: ReactNode;
  "data-testid"?: string;
  "aria-label"?: string;
}

const variants = {
  primary: { variant: "filled", color: "accent" },
  secondary: { variant: "default", color: "gray" },
  subtle: { variant: "subtle", color: "gray" },
  danger: { variant: "light", color: "red" },
  "danger-filled": { variant: "filled", color: "red" },
} as const;

export function Button({
  variant = "secondary",
  size = "sm",
  icon: IconComponent,
  trailingIcon: Trailing,
  loading,
  disabled,
  to,
  href,
  download,
  type = "button",
  fullWidth,
  onClick,
  children,
  ...rest
}: ButtonProps) {
  const common = {
    ...variants[variant],
    // Mantine picks filled-button text color once, not per color scheme, so
    // the accent's text color comes from a token that switches with it.
    c: variant === "primary" && !disabled ? "var(--wtt-on-accent)" : undefined,
    size,
    loading,
    disabled,
    fullWidth,
    fw: 500,
    leftSection: IconComponent ? <IconComponent size={16} /> : undefined,
    rightSection: Trailing ? <Trailing size={14} /> : undefined,
    ...rest,
  };
  if (to) {
    return (
      <MantineButton component={Link} to={to} {...common}>
        {children}
      </MantineButton>
    );
  }
  if (href) {
    return (
      <MantineButton component="a" href={href} download={download} {...common}>
        {children}
      </MantineButton>
    );
  }
  return (
    <MantineButton type={type} onClick={onClick} {...common}>
      {children}
    </MantineButton>
  );
}
