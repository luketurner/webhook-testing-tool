import { Alert } from "@mantine/core";
import type { ReactNode } from "react";

interface NoticeProps {
  tone?: "info" | "success" | "warning" | "danger";
  title?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
}

const colors = {
  info: "gray",
  success: "accent",
  warning: "yellow",
  danger: "red",
} as const;

/** An inline message about state the user should know about. */
export function Notice({
  tone = "info",
  title,
  action,
  children,
}: NoticeProps) {
  return (
    <Alert
      color={colors[tone]}
      variant="light"
      title={title}
      radius="xs"
      styles={{ message: { fontSize: 14 }, title: { fontSize: 14 } }}
      role={tone === "danger" || tone === "warning" ? "alert" : undefined}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          justifyContent: "space-between",
          flexWrap: "wrap",
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>{children}</div>
        {action}
      </div>
    </Alert>
  );
}
