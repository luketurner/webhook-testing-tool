import { useCallback, useState } from "react";
import { Menu, UtilityButton } from "@/design-system";
import { JWTInspector } from "@/components/inspectors/jwt-inspector";
import { useSendRequest } from "@/dashboard/hooks";
import { seedRequests } from "@/util/seed";

export function ToolsMenu() {
  const { mutate: sendRequest } = useSendRequest();
  const [showJWTInspector, setShowJWTInspector] = useState(false);

  const handleTestTcpConnection = useCallback(async () => {
    try {
      await fetch("/api/tcp-connections/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      console.error("TCP test connection error:", error);
    }
  }, []);

  return (
    <>
      <Menu
        trigger={<UtilityButton>Tools</UtilityButton>}
        items={[
          {
            label: "Send test request...",
            items: [
              {
                label: "Send all test requests",
                onSelect: () => seedRequests.forEach((r) => sendRequest(r)),
              },
              ...seedRequests.map((request) => ({
                label: request.name,
                onSelect: () => sendRequest(request),
              })),
            ],
          },
          {
            label: "Export database as SQLite",
            onSelect: () => {
              window.location.href = "/api/db/export";
            },
          },
          { label: "JWT Inspector", onSelect: () => setShowJWTInspector(true) },
          { label: "Test TCP connection", onSelect: handleTestTcpConnection },
        ]}
      />
      <JWTInspector
        open={showJWTInspector}
        onOpenChange={setShowJWTInspector}
      />
    </>
  );
}
