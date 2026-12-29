import { useMemo, useState } from "react";
import {
  ResourceList,
  ResourceListItem,
  StateTag,
  Timestamp,
  Mono,
  Inline,
} from "@/design-system";
import { useResourceList } from "@/dashboard/hooks";
import { ArchivedFilter } from "@/dashboard/lists/archived-filter";
import { BulkActionsMenu } from "@/dashboard/lists/bulk-actions-menu";
import { useBulkActions } from "@/dashboard/lists/use-bulk-actions";
import { useShowArchived } from "@/dashboard/lists/use-show-archived";
import { useSSEContext } from "@/util/hooks/use-sse";
import type { TcpConnectionMeta } from "./schema";

/** The TCP Connections list pane. */
export function TcpConnectionList() {
  const [showArchived, setShowArchived] = useShowArchived(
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
  const bulk = useBulkActions({
    resource: "tcp-connections",
    noun: "TCP connections",
    queryKey: "tcp-connections",
    homeAfterArchive: true,
  });

  return (
    <ResourceList
      title="TCP Connections"
      items={filtered}
      getKey={(connection) => connection.id}
      search={searchQuery}
      onSearch={setSearchQuery}
      searchPlaceholder="Search connections"
      connection={connectionState}
      loading={isLoading}
      empty={
        searchQuery.trim()
          ? `No connections match "${searchQuery}".`
          : "No TCP connections yet."
      }
      toolbar={
        <BulkActionsMenu
          label="TCP connection list actions"
          confirmTitle="Delete all TCP connections?"
          confirmBody={`This permanently deletes ${activeCount} active TCP connection${activeCount === 1 ? "" : "s"}. It can't be undone.`}
          count={activeCount}
          disabled={activeCount === 0}
          actions={bulk}
        />
      }
      filters={
        <ArchivedFilter
          id="show-archived-connections"
          checked={showArchived}
          onChange={setShowArchived}
        />
      }
      renderItem={(connection) => (
        <ResourceListItem
          to={`/tcp-connections/${connection.id}`}
          dimmed={!!connection.archived_timestamp}
          primary={
            <Mono>
              {connection.client_ip}:{connection.client_port}
            </Mono>
          }
          meta={
            <Timestamp value={connection.open_timestamp} interactive={false} />
          }
          secondary={`Port ${connection.server_port}`}
          trailing={
            <Inline gap="xs" wrap={false}>
              {connection.status !== "closed" && (
                <StateTag state={connection.status} />
              )}
              {connection.archived_timestamp && <StateTag state="archived" />}
            </Inline>
          }
        />
      )}
    />
  );
}
