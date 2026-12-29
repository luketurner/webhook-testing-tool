import type { ReactNode } from "react";
import { cx } from "./cx";

const GAPS = {
  0: "gap-0",
  1: "gap-1",
  2: "gap-2",
  3: "gap-3",
  4: "gap-4",
  6: "gap-6",
} as const;

const ALIGNS = {
  start: "items-start",
  center: "items-center",
  end: "items-end",
  baseline: "items-baseline",
  stretch: "items-stretch",
} as const;

interface StackProps {
  direction?: "row" | "column";
  gap?: keyof typeof GAPS;
  align?: "start" | "center" | "end" | "baseline" | "stretch";
  justify?: "start" | "between" | "end";
  wrap?: boolean;
  children: ReactNode;
}

/** Lays children out in a row or column with consistent gaps. */
export function Stack({
  direction = "column",
  gap = 2,
  align,
  justify,
  wrap,
  children,
}: StackProps) {
  return (
    <div
      className={cx(
        "flex min-w-0",
        direction === "row" ? "flex-row" : "flex-col",
        GAPS[gap],
        align && ALIGNS[align],
        justify === "between" && "justify-between",
        justify === "end" && "justify-end",
        wrap && "flex-wrap",
      )}
    >
      {children}
    </div>
  );
}
