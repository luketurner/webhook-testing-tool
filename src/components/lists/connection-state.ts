import type { ConnectionState } from "@/design-system";
import type { SSEConnectionState } from "@/util/hooks/use-sse";

export function toConnectionState(state: SSEConnectionState): ConnectionState {
  if (state === "connected" || state === "connecting") return state;
  return "disconnected";
}
