import { Group, Stack as MantineStack } from "@mantine/core";
import type { ReactNode } from "react";

type Gap = "xs" | "sm" | "md" | "lg" | "xl";

/** Vertical rhythm between blocks. */
export function Stack({
  gap = "md",
  children,
}: {
  gap?: Gap;
  children: ReactNode;
}) {
  return <MantineStack gap={gap}>{children}</MantineStack>;
}

/** Horizontal row of inline items (buttons, tags). */
export function Inline({
  gap = "sm",
  justify,
  wrap = true,
  children,
}: {
  gap?: Gap;
  justify?: "start" | "end" | "space-between";
  wrap?: boolean;
  children: ReactNode;
}) {
  return (
    <Group
      gap={gap}
      wrap={wrap ? "wrap" : "nowrap"}
      justify={
        justify === "end"
          ? "flex-end"
          : justify === "space-between"
            ? "space-between"
            : "flex-start"
      }
    >
      {children}
    </Group>
  );
}
