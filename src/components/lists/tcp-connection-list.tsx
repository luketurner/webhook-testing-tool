import { useMemo, useState } from "react";
import {
  EmptyState,
  ResourceList,
  ResourceListItem,
  StateTag,
  Switch,
  Text,
  Timestamp,
  type ListColumn,
} from "@/design-system";
import { useResourceList } from "@/dashboard/hooks";
import type { TcpConnectionMeta } from "@/tcp-connections/schema";
import { useSSEContext } from "@/util/hooks/use-sse";
import { BulkActionsMenu } from "./bulk-actions-menu";
import { toConnectionState } from "./connection-state";
import { useShowArchived } from "./use-show-archived";

const COLUMNS: ListColumn[] = [
  { key: "client", label: "Client", width: "minmax(0,1fr)" },
  { key: "status", label: "Status", width: "72px" },
  { key: "time", label: "Opened", width: "84px", align: "right" },
];

function matches(connection: TcpConnectionMeta, query: string) {
  return (
    connection.client_ip.toLowerCase().includes(query) ||
    connection.client_port.toString().includes(query) ||
    connection.server_port.toString().includes(query) ||
    connection.status.toLowerCase().includes(query)
  );
}

export function TcpConnectionList() {
  const [showArchived, setShowArchived] = useShowArchived(
    "showArchivedTcpConnections",
  );
  const [search, setSearch] = useState("");
  const { connectionState } = useSSEContext();
  const { data: connections, isLoading } = useResourceList<TcpConnectionMeta>(
    "tcp-connections",
    {
      includeArchived: showArchived,
    },
  );

  const query = search.toLowerCase().trim();
  const filtered = useMemo(
    () =>
      query
        ? (connections ?? []).filter((c) => matches(c, query))
        : (connections ?? []),
    [connections, query],
  );
  const activeCount =
    connections?.filter((c) => !c.archived_timestamp).length ?? 0;

  return (
    <ResourceList
      title="TCP Connections"
      connection={toConnectionState(connectionState)}
      search={search}
      onSearch={setSearch}
      searchPlaceholder="Search connections"
      toolbar={
        <BulkActionsMenu
          label="TCP connection list actions"
          resource="tcp-connections"
          noun="TCP connections"
          count={activeCount}
          disabled={activeCount === 0}
          confirmTitle="Delete All TCP Connections"
          confirmBody={`This will permanently delete ${activeCount} active TCP connection${activeCount !== 1 ? "s" : ""}. This action cannot be undone.`}
        />
      }
      filters={
        <Switch
          label="Show archived"
          checked={showArchived}
          onCheckedChange={setShowArchived}
        />
      }
      columns={COLUMNS}
      items={filtered}
      getKey={(c) => c.id}
      getTo={(c) => `/tcp-connections/${c.id}`}
      renderItem={(connection) => (
        <ResourceListItem
          to={`/tcp-connections/${connection.id}`}
          muted={!!connection.archived_timestamp}
          cells={[
            <Text mono>
              {connection.client_ip}:{connection.client_port}
            </Text>,
            <StateTag state={connection.status} />,
            <Text tone="muted" size="xs">
              <Timestamp
                value={connection.open_timestamp}
                interactive={false}
                format="compact"
              />
            </Text>,
          ]}
        />
      )}
      loading={isLoading}
      empty={
        <EmptyState
          title={
            query
              ? `No connections match "${search}"`
              : "No TCP connections yet."
          }
        />
      }
    />
  );
}
