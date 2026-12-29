import { useCallback, useState } from "react";
import { useNavigate } from "react-router";
import {
  EmptyState,
  IconButton,
  MethodTag,
  ResourceList,
  ResourceListItem,
  StateTag,
  StatusCode,
  Stack,
  Switch,
  Text,
  Timestamp,
  type ListColumn,
} from "@/design-system";
import type { RequestEventMeta } from "@/request-events/schema";
import { useInfiniteRequests } from "@/request-events/use-infinite-requests";
import { useDebouncedValue } from "@/util/hooks/use-debounced-value";
import { useSSEContext } from "@/util/hooks/use-sse";
import { BulkActionsMenu } from "./bulk-actions-menu";
import { toConnectionState } from "./connection-state";
import { useShowArchived } from "./use-show-archived";

const COLUMNS: ListColumn[] = [
  { key: "method", label: "Method", width: "56px" },
  { key: "path", label: "Path", width: "minmax(0,1fr)" },
  { key: "status", label: "Status", width: "52px" },
  { key: "time", label: "Time", width: "84px", align: "right" },
];

function RequestStatus({ request }: { request: RequestEventMeta }) {
  if (request.status === "error") return <StateTag state="error" />;
  if (request.status !== "complete" && !request.response_status) {
    return <StateTag state="running" />;
  }
  return <StatusCode code={request.response_status} />;
}

function RequestRow({ request }: { request: RequestEventMeta }) {
  return (
    <ResourceListItem
      to={`/requests/${request.id}`}
      title={request.request_url}
      muted={!!request.archived_timestamp}
      cells={[
        <MethodTag method={request.request_method} />,
        <Stack direction="row" gap={1} align="center">
          <Text mono truncate>
            {request.request_url}
          </Text>
          {request.http_version === "2.0" && (
            <Text size="xs" tone="muted">
              H2
            </Text>
          )}
          {request.type === "outbound" && <StateTag state="outbound" />}
        </Stack>,
        <RequestStatus request={request} />,
        <Text tone="muted" size="xs">
          <Timestamp
            value={request.request_timestamp}
            interactive={false}
            format="compact"
          />
        </Text>,
      ]}
    />
  );
}

export function RequestList() {
  const [showArchived, setShowArchived] = useShowArchived(
    "showArchivedRequests",
  );
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 250);
  const navigate = useNavigate();
  const { connectionState } = useSSEContext();

  const { data, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteRequests({
      includeArchived: showArchived,
      search: debouncedSearch,
    });
  const requests = data?.pages.flatMap((page) => page.events) ?? [];

  const handleEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <ResourceList
      title="Requests"
      connection={toConnectionState(connectionState)}
      search={search}
      onSearch={setSearch}
      searchPlaceholder="Search requests"
      toolbar={
        <>
          <BulkActionsMenu
            label="Request list actions"
            resource="requests"
            noun="requests"
            disabled={requests.length === 0}
            confirmTitle="Delete All Requests"
            confirmBody="This will permanently delete all active requests. This action cannot be undone."
            onDeleted={() => navigate("/")}
          />
          <IconButton label="New request" icon="plus" to="/requests/new" />
        </>
      }
      filters={
        <Switch
          label="Show archived"
          checked={showArchived}
          onCheckedChange={setShowArchived}
        />
      }
      columns={COLUMNS}
      items={requests}
      getKey={(request) => request.id}
      getTo={(request) => `/requests/${request.id}`}
      renderItem={(request) => <RequestRow request={request} />}
      loading={isLoading}
      onEndReached={handleEndReached}
      loadingMore={isFetchingNextPage}
      empty={
        <EmptyState
          title={
            debouncedSearch.trim()
              ? `No requests match "${debouncedSearch}"`
              : "No requests yet. Send a request to get started."
          }
        />
      }
    />
  );
}
