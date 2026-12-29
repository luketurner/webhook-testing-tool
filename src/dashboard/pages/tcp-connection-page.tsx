import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  Button,
  ConfirmDialog,
  EmptyState,
  KeyValueList,
  Page,
  Skeleton,
  StateTag,
  Tabs,
  Text,
  Timestamp,
  type TabItem,
} from "@/design-system";
import { TcpHandlerExecutionItem } from "@/components/executions/tcp-handler-execution-item";
import { PayloadView } from "@/components/request/payload-view";
import { useResource, useTcpHandlerExecutions } from "@/dashboard/hooks";
import type { TcpConnection } from "@/tcp-connections/schema";
import type { TcpHandlerExecution } from "@/tcp-handler-executions/schema";
import { base64ByteLength } from "@/util/base64";

function byteCount(data: string | null | undefined) {
  return `${data ? base64ByteLength(data) : 0} bytes`;
}

export const TcpConnectionPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const {
    data: connection,
    isLoading,
    error,
  } = useResource<TcpConnection>("tcp-connections", id || "");
  const { data: executions } = useTcpHandlerExecutions<TcpHandlerExecution>(
    id || "",
  );

  if (isLoading) return <Skeleton lines={6} height={24} />;
  if (error || !connection) {
    return (
      <EmptyState
        title={error ? "Failed to load connection" : "Connection not found"}
        action={
          <Button icon="arrow-left" to="/">
            Back to home
          </Button>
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

  const tabs: TabItem[] = [];
  if (connection.received_data) {
    tabs.push({
      value: "received",
      label: "Received data",
      content: (
        <PayloadView
          content={connection.received_data}
          title="Received Data"
          requestId={connection.id}
          contentType="text/plain"
        />
      ),
    });
  }
  if (connection.sent_data) {
    tabs.push({
      value: "sent",
      label: "Sent data",
      content: (
        <PayloadView
          content={connection.sent_data}
          title="Sent Data"
          requestId={connection.id}
          contentType="text/plain"
        />
      ),
    });
  }
  if (executions && executions.length > 0) {
    tabs.push({
      value: "handlers",
      label: `Handlers (${executions.length})`,
      content: executions.map((execution) => (
        <TcpHandlerExecutionItem key={execution.id} execution={execution} />
      )),
    });
  }

  return (
    <Page
      title={
        <Text mono>
          {connection.client_ip}:{connection.client_port}
        </Text>
      }
      tags={<StateTag state={connection.status} />}
      actions={
        <Button
          variant="danger"
          icon="trash"
          onClick={() => setConfirmOpen(true)}
        >
          Delete
        </Button>
      }
      meta={
        <KeyValueList
          layout="inline"
          items={[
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
                  {
                    label: "Duration",
                    value: `${connection.closed_timestamp - connection.open_timestamp} ms`,
                    mono: true,
                  },
                ]
              : []),
            {
              label: "Received",
              value: byteCount(connection.received_data),
              mono: true,
            },
            {
              label: "Sent",
              value: byteCount(connection.sent_data),
              mono: true,
            },
          ]}
        />
      }
    >
      {tabs.length > 0 ? (
        <Tabs label="Connection data" items={tabs} />
      ) : (
        <EmptyState title="No data was exchanged on this connection." />
      )}
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Delete connection?"
        body="This will permanently delete the connection and its data."
        confirmLabel="Delete"
        danger
        onConfirm={handleDelete}
      />
    </Page>
  );
};
