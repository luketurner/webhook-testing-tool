import type { ReactNode } from "react";
import { cn } from "./cn";

export interface TextProps {
  children: ReactNode;
  tone?: "default" | "muted" | "danger";
  size?: "xs" | "sm" | "inherit";
  mono?: boolean;
  weight?: "normal" | "semibold";
  /** Allow breaking long unbroken strings (tokens, URLs). */
  breakAll?: boolean;
  /** Cut to one line with an ellipsis. */
  truncate?: boolean;
  as?: "p" | "span";
}

/** Body text. Use instead of styling spans in pages. */
export function Text({
  children,
  tone = "default",
  size = "sm",
  mono,
  weight = "normal",
  breakAll,
  truncate,
  as: Tag = "p",
}: TextProps) {
  return (
    <Tag
      className={cn(
        size === "xs" && "text-xs",
        size === "sm" && "text-sm",
        mono && "font-mono",
        mono && size === "sm" && "text-[13px]",
        tone === "muted" && "text-muted",
        tone === "danger" && "text-danger",
        weight === "semibold" && "font-semibold",
        truncate
          ? "block min-w-0 truncate"
          : breakAll
            ? "break-all"
            : "wrap-anywhere",
        Tag === "p" && "max-w-prose",
      )}
    >
      {children}
    </Tag>
  );
}

/** Inline code: an env var, a header name, a command. */
export function Code({ children }: { children: ReactNode }) {
  return (
    <code className="bg-wash px-1 font-mono text-[0.92em]">{children}</code>
  );
}
