import type { ReactNode } from "react";
import {
  Button,
  CodeBlock,
  Disclosure,
  ExternalLink,
  KeyValueList,
  Section,
  StateTag,
  Text,
  Timestamp,
} from "@/design-system";

interface ExecutionItemProps {
  /** Which handler ran (name or method + path). */
  summary: ReactNode;
  execution: {
    id: string;
    handler_id: string;
    order: number;
    timestamp: number;
    status: string;
    error_message?: string | null;
    console_output?: string | null;
  };
  /** Route of the handler, if it still exists. */
  handlerTo?: string;
  /** Extra JSON blocks, e.g. locals and response data. */
  data?: { title: string; value: unknown }[];
}

/** One handler run: a summary line that expands to its details and output. */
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
          <Text as="span" truncate>
            {summary}
          </Text>
          {execution.status !== "success" && (
            <StateTag
              state={execution.status === "error" ? "error" : "running"}
            />
          )}
          <Text as="span" muted size="xs">
            <Timestamp value={execution.timestamp} interactive={false} />
          </Text>
        </>
      }
    >
      <KeyValueList
        columns={2}
        items={[
          { label: "Execution ID", value: execution.id, mono: true },
          {
            label: "Ran at",
            value: <Timestamp value={execution.timestamp} />,
          },
          { label: "Handler ID", value: execution.handler_id, mono: true },
          { label: "Order", value: execution.order },
        ]}
      />
      {handlerTo && (
        <Section>
          <Button size="xs" variant="subtle" icon={ExternalLink} to={handlerTo}>
            View handler
          </Button>
        </Section>
      )}
      {execution.error_message && (
        <Section title="Error">
          <Text tone="danger">{execution.error_message}</Text>
        </Section>
      )}
      {execution.console_output && (
        <Section title="Console output">
          <CodeBlock value={execution.console_output} terminal maxHeight />
        </Section>
      )}
      {data.map(
        ({ title, value }) =>
          value != null && (
            <Section key={title} title={title}>
              <CodeBlock
                value={JSON.stringify(value, null, 2)}
                language="json"
                maxHeight
              />
            </Section>
          ),
      )}
    </Disclosure>
  );
}
