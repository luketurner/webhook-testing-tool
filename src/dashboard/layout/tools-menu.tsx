import { useState } from "react";
import { Button, ChevronDown, Menu } from "@/design-system";
import { JWTInspector } from "@/components/authorization/jwt-inspector";
import { useSendRequest } from "@/dashboard/hooks";
import { seedRequests } from "@/util/seed";

export function ToolsMenu() {
  const { mutate: sendRequest } = useSendRequest();
  const [jwtInspectorOpen, setJwtInspectorOpen] = useState(false);

  const testTcpConnection = async () => {
    try {
      await fetch("/api/tcp-connections/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
    } catch (error) {
      console.error("TCP test connection error:", error);
    }
  };

  return (
    <>
      <Menu
        trigger={
          <Button variant="subtle" trailingIcon={ChevronDown}>
            Tools
          </Button>
        }
        items={[
          {
            label: "Send test request",
            items: [
              {
                label: "Send all test requests",
                onSelect: () => seedRequests.forEach((r) => sendRequest(r)),
              },
              { type: "separator" },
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
          {
            label: "JWT Inspector",
            onSelect: () => setJwtInspectorOpen(true),
          },
          { label: "Test TCP connection", onSelect: testTcpConnection },
        ]}
      />
      <JWTInspector
        open={jwtInspectorOpen}
        onOpenChange={setJwtInspectorOpen}
      />
    </>
  );
}
