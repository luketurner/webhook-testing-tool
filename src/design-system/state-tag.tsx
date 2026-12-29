import { Tag, type TagTone } from "./tag";

/** States worth calling out. Anything else (complete, success, closed) shows nothing. */
const STATES: Record<string, { tone: TagTone; label: string }> = {
  error: { tone: "danger", label: "Error" },
  failed: { tone: "danger", label: "Failed" },
  pending: { tone: "primary", label: "Pending" },
  running: { tone: "primary", label: "Running" },
  active: { tone: "primary", label: "Open" },
  archived: { tone: "none", label: "Archived" },
  disabled: { tone: "none", label: "Disabled" },
  outbound: { tone: "none", label: "Outbound" },
  connecting: { tone: "warning", label: "Connecting" },
  disconnected: { tone: "danger", label: "Disconnected" },
  shared: { tone: "primary", label: "Shared" },
  inline: { tone: "none", label: "Inline" },
};

export function StateTag({ state }: { state: string }) {
  const config = STATES[state];
  if (!config) return null;
  return <Tag tone={config.tone}>{config.label}</Tag>;
}
