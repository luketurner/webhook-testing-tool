import type { ReactNode } from "react";
import { cx } from "./cx";

interface TextProps {
  mono?: boolean;
  tone?: "default" | "muted" | "warning" | "danger";
  size?: "xs" | "sm" | "md";
  weight?: "normal" | "semibold";
  truncate?: boolean;
  /** Allow breaking long tokens (URLs, hashes) anywhere. */
  breakAll?: boolean;
  block?: boolean;
  title?: string;
  "data-testid"?: string;
  children: ReactNode;
}

const TONES = {
  default: "",
  muted: "text-muted",
  warning: "text-warning",
  danger: "text-danger",
};

const SIZES = { xs: "text-[11px]", sm: "text-[12px]", md: "text-[13px]" };

export function Text({
  mono,
  tone = "default",
  size,
  weight,
  truncate,
  breakAll,
  block,
  title,
  children,
  ...rest
}: TextProps) {
  const Tag = block ? "div" : "span";
  return (
    <Tag
      title={title}
      data-testid={rest["data-testid"]}
      className={cx(
        mono && "font-mono",
        TONES[tone],
        size && SIZES[size],
        weight === "semibold" && "font-semibold",
        truncate && "block truncate",
        breakAll && "break-all",
        !breakAll && "wrap-anywhere",
      )}
    >
      {children}
    </Tag>
  );
}
