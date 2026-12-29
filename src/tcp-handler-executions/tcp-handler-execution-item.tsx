import { Mono } from "@/design-system";
import { ExecutionItem } from "@/components/executions/execution-item";
import { useResource } from "@/dashboard/hooks";
import type { TcpHandler } from "@/tcp-handlers/schema";
import type { TcpHandlerExecution } from "./schema";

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
      handlerTo={handler ? "/tcp-handler" : undefined}
      summary={handler ? handler.name : <Mono>{execution.handler_id}</Mono>}
    />
  );
}
