import { CodeBlock, PairTable, Section, Stack } from "@/design-system";
import type { MultipartPart } from "./parse-multipart";

/** Each part of a multipart body: its headers and content. */
export function MultipartParts({ parts }: { parts: MultipartPart[] }) {
  return (
    <>
      {parts.map((part, index) => (
        <Section
          key={index}
          title={`Part ${index + 1}${part.name ? `: ${part.name}` : ""}${
            part.filename ? ` (${part.filename})` : ""
          }`}
        >
          <Stack gap="sm">
            <PairTable pairs={part.headers} />
            <CodeBlock value={part.content} maxHeight />
          </Stack>
        </Section>
      ))}
    </>
  );
}
