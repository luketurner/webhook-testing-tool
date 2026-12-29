import { useParams } from "react-router";
import { EmptyState, Skeleton } from "@/design-system";
import { HandlerExecutionItem } from "@/components/executions/handler-execution-item";
import { RequestActionsMenu } from "@/components/request/request-actions-menu";
import { RequestEventView } from "@/components/request/request-event-view";
import { useHandlerExecutions, useResource } from "@/dashboard/hooks";
import type { HandlerExecution } from "@/handler-executions/schema";
import type { RequestEvent } from "@/request-events/schema";

export const RequestPage = () => {
  const { id } = useParams();
  const { data: request, isLoading } = useResource<RequestEvent>(
    "requests",
    id ?? "",
  );
  const { data: executions } = useHandlerExecutions<HandlerExecution>(id || "");

  if (isLoading) return <Skeleton lines={6} height={24} />;
  if (!request) return <EmptyState title="Request not found" />;

  return (
    <RequestEventView
      request={request}
      actions={<RequestActionsMenu request={request} />}
      extraTabs={
        executions && executions.length > 0
          ? [
              {
                value: "handlers",
                label: `Handlers (${executions.length})`,
                content: executions.map((execution) => (
                  <HandlerExecutionItem
                    key={execution.id}
                    execution={execution}
                  />
                )),
              },
            ]
          : []
      }
    />
  );
};
