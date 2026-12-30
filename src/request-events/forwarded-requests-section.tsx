import {
  Inline,
  LinkList,
  MethodPath,
  Section,
  StateTag,
  StatusCode,
} from "@/design-system";
import type { RequestEventMeta } from "./schema";
import { useForwardedRequests } from "./use-forwarded-requests";

/** Lists the calls handlers made with forward(). Hidden when there are none. */
export function ForwardedRequestsSection({ requestId }: { requestId: string }) {
  const { data: forwarded } = useForwardedRequests(requestId);
  if (!forwarded?.length) return null;

  return (
    <Section title="Forwarded requests" level={2}>
      <LinkList
        items={forwarded.map((request) => ({
          key: request.id,
          to: `/requests/${request.id}`,
          primary: (
            <MethodPath
              method={request.request_method}
              path={request.request_url}
            />
          ),
          trailing: <ForwardedRequestOutcome request={request} />,
        }))}
      />
    </Section>
  );
}

function ForwardedRequestOutcome({ request }: { request: RequestEventMeta }) {
  return (
    <Inline gap="xs">
      {request.status === "error" && <StateTag state="error" />}
      <StatusCode code={request.response_status} />
      {request.response_timestamp && (
        <span>{request.response_timestamp - request.request_timestamp}ms</span>
      )}
    </Inline>
  );
}
