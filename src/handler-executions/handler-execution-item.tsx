import { MethodPath, Mono } from "@/design-system";
import { ExecutionItem } from "@/components/executions/execution-item";
import { useResource } from "@/dashboard/hooks";
import type { Handler } from "@/handlers/schema";
import type { HandlerExecution } from "./schema";

const parseJson = (value: string | null | undefined) => {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
};

export function HandlerExecutionItem({
  execution,
}: {
  execution: HandlerExecution;
}) {
  const { data: handler } = useResource<Handler>(
    "handlers",
    execution.handler_id,
  );
  return (
    <ExecutionItem
      execution={execution}
      handlerTo={handler ? `/handlers/${handler.id}` : undefined}
      summary={
        handler ? (
          <>
            {handler.name && <span>{handler.name} </span>}
            <MethodPath method={handler.method} path={handler.path} />
          </>
        ) : (
          <Mono>{execution.handler_id}</Mono>
        )
      }
      data={[
        { title: "Locals", value: parseJson(execution.locals_data) },
        { title: "Response data", value: parseJson(execution.response_data) },
      ]}
    />
  );
}
