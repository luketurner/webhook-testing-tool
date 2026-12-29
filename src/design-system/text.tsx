import { Text as MantineText } from "@mantine/core";
import type { ReactNode } from "react";

interface TextProps {
  children: ReactNode;
  muted?: boolean;
  mono?: boolean;
  size?: "xs" | "sm";
  tone?: "default" | "danger" | "warning";
  weight?: 400 | 500 | 600;
  /** Wrap long unbroken strings (URLs, tokens). */
  breakAll?: boolean;
  /** One line, with an ellipsis. */
  truncate?: boolean;
  as?: "p" | "span" | "div";
}

/** Body text with the few variations the app needs. */
export function Text({
  children,
  muted,
  mono,
  size = "sm",
  tone = "default",
  weight,
  breakAll,
  truncate,
  as = "p",
}: TextProps) {
  const color =
    tone === "danger"
      ? "red.8"
      : tone === "warning"
        ? "#9a5b00"
        : muted
          ? "gray.7"
          : undefined;
  return (
    <MantineText
      component={as}
      size={size}
      c={color}
      ff={mono ? "monospace" : undefined}
      fw={weight}
      m={0}
      truncate={truncate}
      style={
        breakAll
          ? { overflowWrap: "anywhere" }
          : truncate
            ? { flex: 1, minWidth: 0 }
            : undefined
      }
    >
      {children}
    </MantineText>
  );
}

/** Inline monospace text for paths, ids and values. */
export function Mono({ children }: { children: ReactNode }) {
  return <span className="wtt-mono">{children}</span>;
}
