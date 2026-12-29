import { Group, Modal, Stack, Text } from "@mantine/core";
import type { ReactNode } from "react";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
  children?: ReactNode;
}

const widths = { sm: 440, md: 600, lg: 840, xl: 1120 };

/** A centered modal dialog. */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  footer,
  size = "md",
  children,
}: DialogProps) {
  return (
    <Modal
      opened={open}
      onClose={() => onOpenChange(false)}
      title={title}
      size={widths[size]}
      styles={{ title: { fontWeight: 600, fontSize: 16 } }}
    >
      <Stack gap="md">
        {description && (
          <Text size="sm" c="var(--wtt-text-muted)">
            {description}
          </Text>
        )}
        {children}
        {footer && (
          <Group justify="flex-end" gap="sm" mt="xs">
            {footer}
          </Group>
        )}
      </Stack>
    </Modal>
  );
}
