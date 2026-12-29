import { MethodTag, Text } from "@/design-system";
import { useResource } from "@/dashboard/hooks";
import type { HandlerExecution } from "@/handler-executions/schema";
import type { Handler } from "@/handlers/schema";
import { ExecutionItem } from "./execution-item";

function parseJson(value: string | null | undefined): unknown {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export function HandlerExecutionItem({
  execution,
}: {
  execution: HandlerExecution;
}) {
  const { data: handler } = useResource<Handler>(
    "handlers",
    execution.handler_id,
  );
  const locals = parseJson(execution.locals_data);
  const response = parseJson(execution.response_data);

  return (
    <ExecutionItem
      execution={execution}
      handlerTo={handler ? `/handlers/${handler.id}` : undefined}
      summary={
        handler ? (
          <>
            <MethodTag method={handler.method} />
            <Text mono>{handler.path}</Text>
          </>
        ) : (
          <Text mono>{execution.handler_id}</Text>
        )
      }
      data={[
        ...(locals ? [{ title: "Locals", value: locals }] : []),
        ...(response ? [{ title: "Response data", value: response }] : []),
      ]}
    />
  );
}
