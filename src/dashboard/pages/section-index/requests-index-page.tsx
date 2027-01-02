import { Button, Plus } from "@/design-system";
import { useShowArchived } from "@/dashboard/lists/use-show-archived";
import { useInfiniteRequests } from "@/request-events/use-infinite-requests";
import { SectionIndexPage } from "./section-index-page";

/** `#/requests`: opens the newest request in the Requests list. */
export function RequestsIndexPage() {
  const [showArchived] = useShowArchived("showArchivedRequests");
  const { data, isLoading, error } = useInfiniteRequests({
    includeArchived: showArchived,
    search: "",
  });
  return (
    <SectionIndexPage
      basePath="/requests"
      items={data?.pages[0]?.events}
      loading={isLoading}
      error={error}
      showArchived={showArchived}
      emptyTitle="You have no requests."
      emptyAction={
        <Button variant="primary" icon={Plus} to="/requests/new">
          New request
        </Button>
      }
    />
  );
}
