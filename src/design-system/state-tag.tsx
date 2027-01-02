import { Badge } from "@mantine/core";

export type TagState =
  | "error"
  | "failed"
  | "pending"
  | "running"
  | "active"
  | "archived"
  | "disabled"
  | "outbound"
  | "shared"
  | "inline"
  | "verified"
  | "unverified"
  | "module";

const colors: Record<TagState, string> = {
  error: "red",
  failed: "red",
  unverified: "red",
  pending: "gray",
  running: "gray",
  active: "accent",
  archived: "gray",
  disabled: "gray",
  outbound: "gray",
  shared: "gray",
  inline: "gray",
  verified: "accent",
  module: "gray",
};

const labels: Partial<Record<TagState, string>> = {
  unverified: "Not verified",
  module: "Module only",
};

/** A small label for a non-default state. Never use it for the normal case. */
export function StateTag({
  state,
  label,
}: {
  state: TagState;
  label?: string;
}) {
  return (
    <Badge
      color={colors[state]}
      variant="light"
      radius="xs"
      size="sm"
      tt="none"
      fw={500}
      style={{ flex: "none" }}
    >
      {label ?? labels[state] ?? state[0].toUpperCase() + state.slice(1)}
    </Badge>
  );
}
