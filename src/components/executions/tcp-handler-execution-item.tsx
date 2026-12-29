import { Text } from "@/design-system";
import { useResource } from "@/dashboard/hooks";
import type { TcpHandlerExecution } from "@/tcp-handler-executions/schema";
import type { TcpHandler } from "@/tcp-handlers/schema";
import { ExecutionItem } from "./execution-item";

export function TcpHandlerExecutionItem({
  execution,
}: {
  execution: TcpHandlerExecution;
}) {
  const { data: handler } = useResource<TcpHandler>(
    "tcp-handlers",
    execution.handler_id,
  );
  return (
    <ExecutionItem
      execution={execution}
      // There is one TCP handler; its page has no ID in the path.
      handlerTo={handler ? "/tcp-handler" : undefined}
      summary={
        handler ? (
          <Text weight="semibold">{handler.name}</Text>
        ) : (
          <Text mono>{execution.handler_id}</Text>
        )
      }
    />
  );
}
