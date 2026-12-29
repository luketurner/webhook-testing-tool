import { Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

/** Literal text for "nothing here", with an optional next action. */
export function EmptyState({
  title,
  action,
}: {
  title: ReactNode;
  action?: ReactNode;
}) {
  return (
    <Stack gap="sm" align="flex-start" p="md">
      <Text c="var(--wtt-text-muted)" size="sm">
        {title}
      </Text>
      {action}
    </Stack>
  );
}
