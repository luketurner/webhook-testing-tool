import { MethodTag, Row, Text } from "@/design-system";
import { useResource } from "@/dashboard/hooks";
import type { HandlerExecution } from "@/handler-executions/schema";
import type { Handler } from "@/handlers/schema";
import { ExecutionItem } from "./execution-item";
import { parseJsonOrNull } from "./parse-json";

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
      handlerLabel={
        handler ? (
          <Row gap={2}>
            <MethodTag method={handler.method} />
            <Text as="span" mono>
              {handler.path}
            </Text>
          </Row>
        ) : (
          <Text as="span" mono>
            {execution.handler_id}
          </Text>
        )
      }
      status={execution.status}
      timestamp={execution.timestamp}
      executionId={execution.id}
      handlerId={execution.handler_id}
      order={execution.order}
      handlerTo={handler ? `/handlers/${handler.id}` : undefined}
      errorMessage={execution.error_message}
      consoleOutput={execution.console_output}
      data={[
        { title: "Locals", value: parseJsonOrNull(execution.locals_data) },
        {
          title: "Response Data",
          value: parseJsonOrNull(execution.response_data),
        },
      ]}
    />
  );
}
