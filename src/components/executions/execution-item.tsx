import type { ReactNode } from "react";
import {
  Button,
  CodeBlock,
  Disclosure,
  KeyValueList,
  Section,
  StateTag,
  Text,
  Timestamp,
} from "@/design-system";

interface ExecutionItemProps {
  /** What ran, e.g. method and path of the handler. */
  summary: ReactNode;
  execution: {
    id: string;
    handler_id: string;
    order: number;
    status: string;
    timestamp: number;
    error_message?: string | null;
    console_output?: string | null;
  };
  /** Route of the handler, when it still exists. */
  handlerTo?: string;
  /** Extra JSON sections, e.g. locals and response data. */
  data?: { title: string; value: unknown }[];
}

/** One handler run: a summary row that expands to its details and output. */
export function ExecutionItem({
  summary,
  execution,
  handlerTo,
  data = [],
}: ExecutionItemProps) {
  return (
    <Disclosure
      summary={
        <>
          {summary}
          <StateTag state={execution.status} />
        </>
      }
      meta={<Timestamp value={execution.timestamp} interactive={false} />}
    >
      <Section
        title="Execution"
        actions={
          handlerTo && (
            <Button variant="subtle" icon="share" to={handlerTo}>
              View handler
            </Button>
          )
        }
      >
        <KeyValueList
          items={[
            { label: "Execution ID", value: execution.id, mono: true },
            {
              label: "Execution time",
              value: <Timestamp value={execution.timestamp} />,
            },
            { label: "Handler ID", value: execution.handler_id, mono: true },
            { label: "Order", value: execution.order },
          ]}
        />
      </Section>
      {execution.error_message && (
        <Section title="Error message">
          <Text tone="danger">{execution.error_message}</Text>
        </Section>
      )}
      {execution.console_output && (
        <Section title="Console output">
          <CodeBlock value={execution.console_output} terminal />
        </Section>
      )}
      {data.map(({ title, value }) => (
        <Section key={title} title={title}>
          <CodeBlock value={JSON.stringify(value, null, 2)} language="json" />
        </Section>
      ))}
    </Disclosure>
  );
}
