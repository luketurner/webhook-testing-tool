import { CodeBlock, Section, Stack } from "@/design-system";
import { NameValueTable } from "@/components/request/name-value-table";
import type { MultipartPart } from "./multipart";

export function MultipartParts({ parts }: { parts: MultipartPart[] }) {
  return (
    <Stack gap={6}>
      {parts.map((part, index) => (
        <Section
          key={index}
          level="minor"
          title={`Part ${index + 1}${part.name ? ` - ${part.name}` : ""}${part.filename ? ` (${part.filename})` : ""}`}
        >
          {part.headers.length > 0 && (
            <NameValueTable
              label={`Part ${index + 1} headers`}
              pairs={part.headers}
            />
          )}
          <CodeBlock value={part.content} />
        </Section>
      ))}
    </Stack>
  );
}
