import { StateTag, Text } from "@/design-system";

/**
 * A request, connection or handler run's status. The normal outcome
 * ("complete", "success", "closed") is plain text; anything else is a tag.
 */
export function RunStatus({ status }: { status: string }) {
  if (status === "complete" || status === "success" || status === "closed") {
    return (
      <Text as="span" size="xs" tone="muted">
        {status}
      </Text>
    );
  }
  if (status === "error" || status === "failed") {
    return <StateTag state="error">{status}</StateTag>;
  }
  if (status === "active") return <StateTag state="active" />;
  return <StateTag state="running">{status}</StateTag>;
}
