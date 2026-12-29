import { useParams } from "react-router";
import { EmptyState, Section, Skeleton, Stack } from "@/design-system";
import { HandlerExecutionItem } from "@/components/executions/handler-execution-item";
import { RequestActionsMenu } from "@/components/request/request-actions-menu";
import { RequestDetail } from "@/components/request/request-detail";
import { useHandlerExecutions, useResource } from "@/dashboard/hooks";
import type { HandlerExecution } from "@/handler-executions/schema";
import type { RequestEvent } from "@/request-events/schema";

export const RequestPage = () => {
  const { id } = useParams();
  const { data: request, isLoading } = useResource<RequestEvent>(
    "requests",
    id!,
  );
  const { data: executions, isLoading: executionsLoading } =
    useHandlerExecutions<HandlerExecution>(id || "");

  if (isLoading) return <Skeleton height={600} />;
  if (!request) return <EmptyState padded title="Request not found" />;

  return (
    <RequestDetail
      request={request}
      actions={<RequestActionsMenu request={request} />}
    >
      {executions && executions.length > 0 && (
        <Section title="Handler Executions">
          {executionsLoading ? (
            <Skeleton height={80} />
          ) : (
            <Stack gap={0}>
              {executions.map((execution) => (
                <HandlerExecutionItem
                  key={execution.id}
                  execution={execution}
                />
              ))}
            </Stack>
          )}
        </Section>
      )}
    </RequestDetail>
  );
};
