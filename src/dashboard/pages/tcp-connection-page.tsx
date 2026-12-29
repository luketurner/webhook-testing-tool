import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  KeyValueList,
  Page,
  PageSkeleton,
  Section,
  Stack,
  StateTag,
  Timestamp,
  Trash2,
  Mono,
} from "@/design-system";
import { PayloadDisplay } from "@/components/payload/payload-display";
import { useResource, useTcpHandlerExecutions } from "@/dashboard/hooks";
import type { TcpConnection } from "@/tcp-connections/schema";
import { TcpHandlerExecutionItem } from "@/tcp-handler-executions/tcp-handler-execution-item";
import type { TcpHandlerExecution } from "@/tcp-handler-executions/schema";
import { base64ByteLength } from "@/util/base64";

const bytes = (data: string | null | undefined) =>
  `${data ? base64ByteLength(data) : 0} bytes`;

export const TcpConnectionPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const {
    data: connection,
    isLoading,
    error,
  } = useResource<TcpConnection>("tcp-connections", id || "");
  const { data: executions } = useTcpHandlerExecutions<TcpHandlerExecution>(
    id || "",
  );

  if (isLoading) return <PageSkeleton />;
  if (error || !connection) {
    return (
      <EmptyState
        title={
          error ? "Failed to load the connection." : "Connection not found."
        }
      />
    );
  }

  const handleDelete = async () => {
    try {
      await fetch(`/api/tcp-connections/${id}`, { method: "DELETE" });
      navigate("/");
    } catch (deleteError) {
      console.error("Failed to delete connection:", deleteError);
    }
  };

  return (
    <Page
      title={
        <Mono>
          {connection.client_ip}:{connection.client_port}
        </Mono>
      }
      titleAside={
        connection.status !== "closed" && <StateTag state={connection.status} />
      }
      actions={
        <Button
          variant="danger"
          icon={Trash2}
          onClick={() => setConfirmDelete(true)}
        >
          Delete
        </Button>
      }
      meta={
        <KeyValueList
          columns={2}
          items={[
            { label: "Status", value: connection.status },
            {
              label: "Server",
              value: `${connection.server_ip}:${connection.server_port}`,
              mono: true,
            },
            {
              label: "Opened",
              value: <Timestamp value={connection.open_timestamp} />,
            },
            connection.closed_timestamp && {
              label: "Closed",
              value: <Timestamp value={connection.closed_timestamp} />,
            },
            { label: "Received", value: bytes(connection.received_data) },
            { label: "Sent", value: bytes(connection.sent_data) },
            connection.closed_timestamp && {
              label: "Duration",
              value: `${connection.closed_timestamp - connection.open_timestamp} ms`,
            },
          ]}
        />
      }
    >
      {executions && executions.length > 0 && (
        <Section title="Handler executions" level={2}>
          <Stack gap="xs">
            {executions.map((execution) => (
              <TcpHandlerExecutionItem
                key={execution.id}
                execution={execution}
              />
            ))}
          </Stack>
        </Section>
      )}
      {connection.received_data && (
        <Section title="Received data" level={2}>
          <PayloadDisplay
            key={connection.id}
            content={connection.received_data}
            title="Received data"
            requestId={connection.id}
            contentType="text/plain"
          />
        </Section>
      )}
      {connection.sent_data && (
        <Section title="Sent data" level={2}>
          <PayloadDisplay
            key={connection.id}
            content={connection.sent_data}
            title="Sent data"
            requestId={connection.id}
            contentType="text/plain"
          />
        </Section>
      )}
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this connection?"
        body="This permanently deletes the connection and its data. It can't be undone."
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
      />
    </Page>
  );
};
