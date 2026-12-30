import { useParams } from "react-router";
import { EmptyState, PageSkeleton, Section, Stack } from "@/design-system";
import { useHandlerExecutions, useResource } from "@/dashboard/hooks";
import { HandlerExecutionItem } from "@/handler-executions/handler-execution-item";
import type { HandlerExecution } from "@/handler-executions/schema";
import { ForwardedFromLink } from "@/request-events/forwarded-from-link";
import { ForwardedRequestsSection } from "@/request-events/forwarded-requests-section";
import { RequestActionsMenu } from "@/request-events/request-actions-menu";
import { RequestDetail } from "@/request-events/request-detail";
import type { RequestEvent } from "@/request-events/schema";

export const RequestPage = () => {
  const { id } = useParams();
  const { data: request, isLoading } = useResource<RequestEvent>(
    "requests",
    id,
  );
  const { data: executions } = useHandlerExecutions<HandlerExecution>(id || "");

  if (isLoading) return <PageSkeleton />;
  if (!request) return <EmptyState title="Request not found." />;

  return (
    <RequestDetail
      request={request}
      actions={<RequestActionsMenu request={request} />}
    >
      {request.parent_request_id && (
        <ForwardedFromLink parentId={request.parent_request_id} />
      )}
      {executions && executions.length > 0 && (
        <Section title="Handler executions" level={2}>
          <Stack gap="xs">
            {executions.map((execution) => (
              <HandlerExecutionItem key={execution.id} execution={execution} />
            ))}
          </Stack>
        </Section>
      )}
      {request.type === "inbound" && (
        <ForwardedRequestsSection requestId={request.id} />
      )}
    </RequestDetail>
  );
};
