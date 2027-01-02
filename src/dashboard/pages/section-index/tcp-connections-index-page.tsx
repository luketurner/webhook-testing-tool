import { useResourceList } from "@/dashboard/hooks";
import { useShowArchived } from "@/dashboard/lists/use-show-archived";
import type { TcpConnectionMeta } from "@/tcp-connections/schema";
import { SectionIndexPage } from "./section-index-page";

/** `#/tcp-connections`: opens the newest TCP connection. */
export function TcpConnectionsIndexPage() {
  const [showArchived] = useShowArchived("showArchivedTcpConnections");
  const {
    data: connections,
    isLoading,
    error,
  } = useResourceList<TcpConnectionMeta>("tcp-connections", {
    includeArchived: showArchived,
  });
  return (
    <SectionIndexPage
      basePath="/tcp-connections"
      items={connections}
      loading={isLoading}
      error={error}
      showArchived={showArchived}
      emptyTitle="You have no TCP connections."
    />
  );
}
