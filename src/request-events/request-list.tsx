import { useCallback, useState } from "react";
import {
  IconButton,
  MethodPath,
  EmptyState,
  Inline,
  Plus,
  ResourceList,
  ResourceListItem,
  StateTag,
  StatusCode,
  Text,
  Timestamp,
} from "@/design-system";
import { ArchivedFilter } from "@/dashboard/lists/archived-filter";
import { BulkActionsMenu } from "@/dashboard/lists/bulk-actions-menu";
import { useBulkActions } from "@/dashboard/lists/use-bulk-actions";
import { useShowArchived } from "@/dashboard/lists/use-show-archived";
import { useDebouncedValue } from "@/util/hooks/use-debounced-value";
import { useSSEContext } from "@/util/hooks/use-sse";
import type { RequestEventMeta } from "./schema";
import { useInfiniteRequests } from "./use-infinite-requests";

/** The Requests list pane. */
export function RequestList() {
  const [showArchived, setShowArchived] = useShowArchived(
    "showArchivedRequests",
  );
  const [searchQuery, setSearchQuery] = useState("");
  const debouncedSearch = useDebouncedValue(searchQuery, 250);
  const { connectionState } = useSSEContext();

  const { data, isLoading, hasNextPage, isFetchingNextPage, fetchNextPage } =
    useInfiniteRequests({
      includeArchived: showArchived,
      search: debouncedSearch,
    });
  const events = data?.pages.flatMap((page) => page.events) ?? [];

  const bulk = useBulkActions({
    resource: "requests",
    noun: "requests",
    queryKey: "requests",
    homeAfterDelete: true,
  });

  const onEndReached = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return (
    <ResourceList
      title="Requests"
      items={events}
      getKey={(request) => request.id}
      renderItem={(request) => <RequestRow request={request} />}
      search={searchQuery}
      onSearch={setSearchQuery}
      searchPlaceholder="Search requests"
      connection={connectionState}
      loading={isLoading}
      virtual
      onEndReached={onEndReached}
      empty={
        debouncedSearch.trim()
          ? `No requests match "${debouncedSearch}".`
          : "No requests yet. Requests sent to the webhook server appear here."
      }
      toolbar={
        <>
          <IconButton label="New request" icon={Plus} to="/requests/new" />
          <BulkActionsMenu
            label="Request list actions"
            confirmTitle="Delete all requests?"
            confirmBody="This permanently deletes all active requests. It can't be undone."
            disabled={events.length === 0}
            actions={bulk}
          />
        </>
      }
      filters={
        <ArchivedFilter
          id="show-archived-requests"
          checked={showArchived}
          onChange={setShowArchived}
        />
      }
      footer={isFetchingNextPage && <EmptyState title="Loading more…" />}
    />
  );
}

function RequestRow({ request }: { request: RequestEventMeta }) {
  const isArchived = !!request.archived_timestamp;
  return (
    <ResourceListItem
      to={`/requests/${request.id}`}
      title={request.request_url}
      dimmed={isArchived}
      primary={
        <MethodPath
          method={request.request_method}
          path={request.request_url}
        />
      }
      meta={<Timestamp value={request.request_timestamp} interactive={false} />}
      secondary={
        request.response_status ? (
          <StatusCode
            code={request.response_status}
            text={request.response_status_message}
          />
        ) : request.status === "error" ? (
          <Text as="span" size="xs" tone="danger">
            No response (error)
          </Text>
        ) : (
          "Waiting for response"
        )
      }
      trailing={
        <Inline gap="xs" wrap={false}>
          {request.http_version === "2.0" && (
            <StateTag state="pending" label="HTTP/2" />
          )}
          {request.type === "outbound" && <StateTag state="outbound" />}
          {isArchived && <StateTag state="archived" />}
        </Inline>
      }
    />
  );
}
