import { useMemo, useState } from "react";
import {
  EmptyState,
  ResourceList,
  ResourceListItem,
  Row,
  StateTag,
  Text,
  Timestamp,
} from "@/design-system";
import { RunStatus } from "@/components/run-status";
import { useResourceList } from "@/dashboard/hooks";
import type { TcpConnectionMeta } from "@/tcp-connections/schema";
import { useSSEContext } from "@/util/hooks/use-sse";
import { ListActionsMenu } from "./list-actions-menu";
import { ShowArchivedSwitch } from "./show-archived-switch";
import { useStoredFlag } from "./use-stored-flag";

export function TcpConnectionList() {
  const [showArchived, setShowArchived] = useStoredFlag(
    "showArchivedTcpConnections",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const { connectionState } = useSSEContext();
  const { data: connections, isLoading } = useResourceList<TcpConnectionMeta>(
    "tcp-connections",
    {
      includeArchived: showArchived,
    },
  );

  const filtered = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!connections || !query) return connections ?? [];
    return connections.filter(
      (c) =>
        c.client_ip.toLowerCase().includes(query) ||
        c.client_port.toString().includes(query) ||
        c.server_port.toString().includes(query) ||
        c.status.toLowerCase().includes(query),
    );
  }, [connections, searchQuery]);

  const activeCount =
    connections?.filter((c) => !c.archived_timestamp).length ?? 0;

  return (
    <ResourceList
      title="TCP Connections"
      items={filtered}
      getKey={(connection) => connection.id}
      renderItem={(connection) => (
        <ResourceListItem
          to={`/tcp-connections/${connection.id}`}
          dimmed={!!connection.archived_timestamp}
          cells={[
            <Row gap={2}>
              <Text as="span" mono truncate>
                {connection.client_ip}:{connection.client_port}
              </Text>
              {connection.archived_timestamp && <StateTag state="archived" />}
            </Row>,
            <RunStatus status={connection.status} />,
            <Timestamp value={connection.open_timestamp} variant="compact" />,
          ]}
        />
      )}
      columns={[
        { label: "Client", width: "minmax(0,1fr)" },
        { label: "Status", width: "4.5rem" },
        { label: "Opened", width: "4.5rem", align: "end" },
      ]}
      search={searchQuery}
      onSearch={setSearchQuery}
      searchLabel="Search connections"
      connection={connectionState}
      loading={isLoading}
      toolbar={
        <ListActionsMenu
          label="TCP connection list actions"
          resource="tcp-connections"
          noun="TCP connections"
          navigateHomeAfter="archive"
          count={activeCount}
          hasItems={activeCount > 0}
          deleteTitle="Delete All TCP Connections"
          deleteBody={`This will permanently delete ${activeCount} active TCP connection${activeCount !== 1 ? "s" : ""}. This action cannot be undone.`}
        />
      }
      filters={
        <ShowArchivedSwitch checked={showArchived} onChange={setShowArchived} />
      }
      empty={
        <EmptyState
          title={
            connections && connections.length > 0 && searchQuery.trim()
              ? `No connections found matching "${searchQuery}"`
              : "No TCP connections yet."
          }
        />
      }
    />
  );
}
