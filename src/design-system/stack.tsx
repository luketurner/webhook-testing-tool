import type { ReactNode } from "react";
import { cn } from "./cn";

const gaps = {
  0: "gap-0",
  1: "gap-1",
  2: "gap-2",
  3: "gap-3",
  4: "gap-4",
  6: "gap-6",
};

/** Vertical rhythm for a group of elements. */
export function Stack({
  gap = 4,
  grow,
  children,
}: {
  gap?: keyof typeof gaps;
  /** Take the remaining width inside a Row. */
  grow?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex min-w-0 flex-col", gaps[gap], grow && "flex-1")}>
      {children}
    </div>
  );
}

/** A horizontal row of controls or text. */
export function Row({
  gap = 2,
  justify = "start",
  wrap,
  children,
}: {
  gap?: keyof typeof gaps;
  justify?: "start" | "between" | "end";
  wrap?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-center",
        gaps[gap],
        justify === "between" && "justify-between",
        justify === "end" && "justify-end",
        wrap && "flex-wrap",
      )}
    >
      {children}
    </div>
  );
}
