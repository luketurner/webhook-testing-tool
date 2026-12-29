import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import {
  Button,
  CodeBlock,
  Disclosure,
  ErrorMessage,
  KeyValueList,
  Row,
  Section,
  Text,
  Timestamp,
} from "@/design-system";
import { RunStatus } from "@/components/run-status";

export interface ExecutionItemProps {
  /** The handler, e.g. method and path or its name. */
  handlerLabel: ReactNode;
  status: string;
  timestamp: number;
  executionId: string;
  handlerId: string;
  order: number;
  /** Link to the handler, when it still exists. */
  handlerTo?: string;
  errorMessage?: string | null;
  consoleOutput?: string | null;
  /** Further JSON blocks: locals, response data. */
  data?: { title: string; value: unknown }[];
}

/** One handler run, collapsed to a line, expanding to its details. */
export function ExecutionItem({
  handlerLabel,
  status,
  timestamp,
  executionId,
  handlerId,
  order,
  handlerTo,
  errorMessage,
  consoleOutput,
  data = [],
}: ExecutionItemProps) {
  return (
    <Disclosure
      summary={
        <Row justify="between" gap={4}>
          <Row gap={3}>
            {handlerLabel}
            <RunStatus status={status} />
          </Row>
          <Text as="span" size="xs" tone="muted">
            <Timestamp value={timestamp} variant="plain" />
          </Text>
        </Row>
      }
    >
      <KeyValueList
        columns={2}
        items={[
          { label: "Execution ID", value: executionId, mono: true },
          { label: "Execution Time", value: <Timestamp value={timestamp} /> },
          { label: "Handler ID", value: handlerId, mono: true },
          { label: "Order", value: String(order), mono: true },
        ]}
      />
      {handlerTo && (
        <Row>
          <Button size="sm" variant="subtle" icon={ExternalLink} to={handlerTo}>
            View Handler
          </Button>
        </Row>
      )}
      {errorMessage && (
        <ErrorMessage title="Error Message" error={errorMessage} />
      )}
      {consoleOutput && (
        <Section title="Console Output" level="minor">
          <CodeBlock value={consoleOutput} size="xs" />
        </Section>
      )}
      {data
        .filter((d) => d.value != null)
        .map((d) => (
          <Section key={d.title} title={d.title} level="minor">
            <CodeBlock
              value={JSON.stringify(d.value, null, 2)}
              language="json"
              size="xs"
            />
          </Section>
        ))}
    </Disclosure>
  );
}
