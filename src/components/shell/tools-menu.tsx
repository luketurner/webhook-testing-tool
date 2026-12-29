import { Menu, RailButton } from "@/design-system";
import { useSendRequest } from "@/dashboard/hooks";
import { seedRequests } from "@/util/seed";

async function testTcpConnection() {
  try {
    await fetch("/api/tcp-connections/test", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("TCP test connection error:", error);
  }
}

export function ToolsMenu({
  onOpenJwtInspector,
}: {
  onOpenJwtInspector: () => void;
}) {
  const { mutate: sendRequest } = useSendRequest();

  return (
    <Menu
      placement="right-end"
      trigger={<RailButton icon="wrench" text="Tools" />}
      items={[
        {
          label: "Send test request...",
          icon: "send-message",
          items: [
            {
              label: "Send all test requests",
              onSelect: () => seedRequests.forEach((r) => sendRequest(r)),
            },
            { divider: true },
            ...seedRequests.map((request) => ({
              label: request.name,
              onSelect: () => sendRequest(request),
            })),
          ],
        },
        {
          label: "Export database as SQLite",
          icon: "database",
          onSelect: () => {
            window.location.href = "/api/db/export";
          },
        },
        {
          label: "JWT Inspector",
          icon: "key",
          onSelect: onOpenJwtInspector,
        },
        {
          label: "Test TCP connection",
          icon: "satellite",
          onSelect: testTcpConnection,
        },
      ]}
    />
  );
}
