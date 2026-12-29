import { Plus } from "lucide-react";
import { useState } from "react";
import {
  EmptyState,
  IconButton,
  MethodTag,
  ResourceList,
  ResourceListItem,
  Row,
  StateTag,
  StatusCode,
  Text,
  Timestamp,
} from "@/design-system";
import { RunStatus } from "@/components/run-status";
import type { RequestEventMeta } from "@/request-events/schema";
import { useInfiniteRequests } from "@/request-events/use-infinite-requests";
import { useDebouncedValue } from "@/util/hooks/use-debounced-value";
import { useSSEContext } from "@/util/hooks/use-sse";
import { ListActionsMenu } from "./list-actions-menu";
import { ShowArchivedSwitch } from "./show-archived-switch";
import { useStoredFlag } from "./use-stored-flag";

function RequestRow({ request }: { request: RequestEventMeta }) {
  const archived = !!request.archived_timestamp;
  return (
    <ResourceListItem
      to={`/requests/${request.id}`}
      dimmed={archived}
      title={request.request_url}
      cells={[
        <MethodTag method={request.request_method} />,
        <Row gap={2}>
          <Text as="span" mono truncate>
            {request.request_url}
          </Text>
          {request.http_version === "2.0" && <StateTag state="h2" />}
          {request.type === "outbound" && <StateTag state="outbound" />}
          {archived && <StateTag state="archived" />}
        </Row>,
        request.response_status ? (
          <StatusCode code={request.response_status} />
        ) : (
          <RunStatus status={request.status} />
        ),
        <Timestamp value={request.request_timestamp} variant="compact" />,
      ]}
    />
  );
}

export function RequestList() {
  const [showArchived, setShowArchived] = useStoredFlag("showArchivedRequests");
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery, 250);
  const { connectionState } = useSSEContext();

  const { data, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteRequests({
      includeArchived: showArchived,
      search: debouncedSearch,
    });
  const events = data?.pages.flatMap((page) => page.events) ?? [];

  return (
    <ResourceList
      title="Requests"
      items={events}
      getKey={(request) => request.id}
      renderItem={(request) => <RequestRow request={request} />}
      search={searchQuery}
      onSearch={setSearchQuery}
      searchLabel="Search requests"
      connection={connectionState}
      loading={isLoading}
      onEndReached={hasNextPage ? fetchNextPage : undefined}
      loadingMore={isFetchingNextPage}
      columns={[
        { label: "Method", width: "4.25rem" },
        { label: "Path", width: "minmax(0,1fr)" },
        { label: "Status", width: "3.5rem" },
        { label: "Time", width: "4.5rem", align: "end" },
      ]}
      toolbar={
        <>
          <ListActionsMenu
            label="Request list actions"
            resource="requests"
            noun="requests"
            navigateHomeAfter="delete"
            hasItems={events.length > 0}
            deleteTitle="Delete All Requests"
            deleteBody="This will permanently delete all active requests. This action cannot be undone."
          />
          <IconButton label="New Request" icon={Plus} to="/requests/new" />
        </>
      }
      filters={
        <ShowArchivedSwitch checked={showArchived} onChange={setShowArchived} />
      }
      empty={
        <EmptyState
          title={
            debouncedSearch.trim()
              ? `No requests found matching "${debouncedSearch}"`
              : "No requests yet. Send a request to get started."
          }
        />
      }
    />
  );
}
