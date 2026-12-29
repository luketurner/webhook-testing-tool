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
      handlerLabel={
        <Text as="span" weight="semibold">
          {handler ? handler.name : execution.handler_id}
        </Text>
      }
      status={execution.status}
      timestamp={execution.timestamp}
      executionId={execution.id}
      handlerId={execution.handler_id}
      order={execution.order}
      handlerTo={handler ? "/tcp-handler" : undefined}
      errorMessage={execution.error_message}
      consoleOutput={execution.console_output}
    />
  );
}
