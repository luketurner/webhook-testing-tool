import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { QuickOpen, Text } from "@/design-system";
import { useInfiniteRequests } from "@/request-events/use-infinite-requests";
import type { RequestEventMeta } from "@/request-events/schema";
import { useDebouncedValue } from "@/util/hooks/use-debounced-value";

interface RequestQuickOpenProps {
  open: boolean;
  onClose: () => void;
}

/** Cmd/Ctrl+K: jump to a request by path. */
export function RequestQuickOpen({ open, onClose }: RequestQuickOpenProps) {
  const [query, setQuery] = useState("");
  const navigate = useNavigate();
  const search = useDebouncedValue(query, 200);
  const { data } = useInfiniteRequests({ includeArchived: false, search });
  // Stable identity: the omnibar resets its query when its items change.
  const requests = useMemo(
    () => data?.pages[0]?.events.slice(0, 20) ?? [],
    [data],
  );

  return (
    <QuickOpen<RequestEventMeta>
      open={open}
      onClose={onClose}
      items={requests}
      query={query}
      onQueryChange={setQuery}
      onSelect={(request) => navigate(`/requests/${request.id}`)}
      getKey={(request) => request.id}
      renderItem={(request) => ({
        text: (
          <Text mono>
            {request.request_method} {request.request_url}
          </Text>
        ),
        label: request.response_status ? String(request.response_status) : "",
      })}
      placeholder="Jump to a request by path"
      empty="No matching requests"
    />
  );
}
