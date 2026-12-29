import { Group, Stack } from "@mantine/core";
import type { ReactNode } from "react";

interface PageProps {
  title: ReactNode;
  /** Shown beside the title, e.g. a status code. */
  titleAside?: ReactNode;
  /** Usually a KeyValueList. */
  meta?: ReactNode;
  actions?: ReactNode;
  /** Caps the width for form pages. */
  narrow?: boolean;
  children?: ReactNode;
}

/** Detail-page frame: title line, metadata, then content. */
export function Page({
  title,
  titleAside,
  meta,
  actions,
  narrow,
  children,
}: PageProps) {
  return (
    <div className="wtt-page" data-narrow={narrow || undefined}>
      <Stack gap="lg">
        <Stack gap="sm">
          <Group justify="space-between" wrap="nowrap" align="flex-start">
            <Group gap="md" align="baseline" wrap="wrap" miw={0}>
              <h1 className="wtt-page-title">{title}</h1>
              {titleAside}
            </Group>
            {actions && (
              <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
                {actions}
              </Group>
            )}
          </Group>
          {meta}
        </Stack>
        {children && <div>{children}</div>}
      </Stack>
    </div>
  );
}
