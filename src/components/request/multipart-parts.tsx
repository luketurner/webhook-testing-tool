import { CodeBlock, Section } from "@/design-system";
import { KvTable } from "./kv-table";
import type { MultipartPart } from "./multipart";

export function MultipartParts({ parts }: { parts: MultipartPart[] }) {
  return (
    <>
      {parts.map((part, index) => (
        <Section
          key={index}
          title={[
            `Part ${index + 1}`,
            part.name && ` - ${part.name}`,
            part.filename && ` (${part.filename})`,
          ]
            .filter(Boolean)
            .join("")}
        >
          {part.headers.length > 0 && <KvTable entries={part.headers} />}
          <CodeBlock value={part.content} />
        </Section>
      ))}
    </>
  );
}
