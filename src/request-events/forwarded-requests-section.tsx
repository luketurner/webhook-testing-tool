import { Link } from "react-router";
import { DataSection } from "@/components/data-section";
import { HttpMethodBadge } from "@/components/http-method-badge";
import { StatusBadge } from "@/components/status-badge";
import type { RequestEventMeta } from "./schema";
import { useForwardedRequests } from "./use-forwarded-requests";

/** Lists the calls handlers made with forward(). Hidden when there are none. */
export function ForwardedRequestsSection({ requestId }: { requestId: string }) {
  const { data: forwarded } = useForwardedRequests(requestId);
  if (!forwarded?.length) return null;

  return (
    <DataSection title="Forwarded requests">
      <div className="space-y-2">
        {forwarded.map((request) => (
          <ForwardedRequestItem key={request.id} request={request} />
        ))}
      </div>
    </DataSection>
  );
}

function ForwardedRequestItem({ request }: { request: RequestEventMeta }) {
  return (
    <Link
      to={`/requests/${request.id}`}
      className="flex items-center gap-2 w-full p-2 hover:bg-muted rounded"
    >
      <HttpMethodBadge method={request.request_method} />
      <span className="font-medium font-mono truncate">
        {request.request_url}
      </span>
      <StatusBadge status={request.status} />
      {request.response_status && (
        <span className="text-sm">{request.response_status}</span>
      )}
      {request.response_timestamp && (
        <span className="text-xs text-muted-foreground ml-auto">
          {request.response_timestamp - request.request_timestamp}ms
        </span>
      )}
    </Link>
  );
}
