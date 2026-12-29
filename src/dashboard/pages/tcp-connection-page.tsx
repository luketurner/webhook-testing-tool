import { ArrowLeft, Trash2 } from "lucide-react";
import { useNavigate, useParams } from "react-router";
import {
  Button,
  Columns,
  EmptyState,
  KeyValueList,
  Page,
  Section,
  Skeleton,
  Stack,
  Text,
  Timestamp,
} from "@/design-system";
import { TcpHandlerExecutionItem } from "@/components/executions/tcp-handler-execution-item";
import { PayloadDisplay } from "@/components/payload/payload-display";
import { RunStatus } from "@/components/run-status";
import { useResource, useTcpHandlerExecutions } from "@/dashboard/hooks";
import type { TcpConnection } from "@/tcp-connections/schema";
import type { TcpHandlerExecution } from "@/tcp-handler-executions/schema";
import { base64ByteLength } from "@/util/base64";

const byteCount = (data: string | null | undefined) =>
  `${data ? base64ByteLength(data) : 0} bytes`;

export const TcpConnectionPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    data: connection,
    isLoading,
    error,
  } = useResource<TcpConnection>("tcp-connections", id || "");
  const { data: executions, isLoading: executionsLoading } =
    useTcpHandlerExecutions<TcpHandlerExecution>(id || "");

  if (isLoading) return <Skeleton height={400} />;

  if (error || !connection) {
    return (
      <Page
        title="TCP Connection"
        before={
          <Button variant="subtle" size="sm" icon={ArrowLeft} to="/">
            Back to Home
          </Button>
        }
      >
        <EmptyState
          title={error ? "Failed to load connection" : "Connection not found"}
        />
      </Page>
    );
  }

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to delete this connection?")) {
      return;
    }
    try {
      await fetch(`/api/tcp-connections/${id}`, { method: "DELETE" });
      navigate("/");
    } catch (error) {
      console.error("Failed to delete connection:", error);
    }
  };

  return (
    <Page
      title={
        <Text as="span" size="inherit" mono>
          {connection.client_ip}:{connection.client_port}
        </Text>
      }
      status={<RunStatus status={connection.status} />}
      before={
        <Button variant="subtle" size="sm" icon={ArrowLeft} to="/">
          Back
        </Button>
      }
      actions={
        <Button variant="danger" size="sm" icon={Trash2} onPress={handleDelete}>
          Delete
        </Button>
      }
    >
      <Columns>
        <Section title="Connection Information">
          <KeyValueList
            items={[
              {
                label: "Status",
                value: <RunStatus status={connection.status} />,
              },
              {
                label: "Client",
                value: `${connection.client_ip}:${connection.client_port}`,
                mono: true,
              },
              {
                label: "Server",
                value: `${connection.server_ip}:${connection.server_port}`,
                mono: true,
              },
              {
                label: "Opened",
                value: <Timestamp value={connection.open_timestamp} />,
              },
              ...(connection.closed_timestamp
                ? [
                    {
                      label: "Closed",
                      value: <Timestamp value={connection.closed_timestamp} />,
                    },
                  ]
                : []),
            ]}
          />
        </Section>
        <Section title="Connection Statistics">
          <KeyValueList
            items={[
              {
                label: "Data Received",
                value: byteCount(connection.received_data),
                mono: true,
              },
              {
                label: "Data Sent",
                value: byteCount(connection.sent_data),
                mono: true,
              },
              ...(connection.open_timestamp && connection.closed_timestamp
                ? [
                    {
                      label: "Duration",
                      value: `${connection.closed_timestamp - connection.open_timestamp}ms`,
                      mono: true,
                    },
                  ]
                : []),
            ]}
          />
        </Section>
      </Columns>

      {executions && executions.length > 0 && (
        <Section title="Handler Executions">
          {executionsLoading ? (
            <Skeleton height={80} />
          ) : (
            <Stack gap={0}>
              {executions.map((execution) => (
                <TcpHandlerExecutionItem
                  key={execution.id}
                  execution={execution}
                />
              ))}
            </Stack>
          )}
        </Section>
      )}

      {connection.received_data && (
        <Section title="Received Data">
          <PayloadDisplay
            content={connection.received_data}
            title="Received Data"
            requestId={connection.id}
            contentType="text/plain"
          />
        </Section>
      )}

      {connection.sent_data && (
        <Section title="Sent Data">
          <PayloadDisplay
            content={connection.sent_data}
            title="Sent Data"
            requestId={connection.id}
            contentType="text/plain"
          />
        </Section>
      )}
    </Page>
  );
};
