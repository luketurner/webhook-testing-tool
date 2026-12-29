import { useQuery } from "@tanstack/react-query";
import {
  CodeBlock,
  ErrorMessage,
  Skeleton,
  Stack,
  Text,
} from "@/design-system";
import { formatByteSize } from "@/util/byte-size";
import type { EmailId } from "./schema";

// Rendering megabytes of base64 attachments would freeze the page.
const MAX_DISPLAY_BYTES = 256 * 1024;

export function RawEmail({ id }: { id: EmailId }) {
  const { data, error } = useQuery({
    queryKey: ["email-raw", id],
    queryFn: async () => {
      const response = await fetch(`/api/emails/${id}/raw`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = await response.arrayBuffer();
      return {
        source: new TextDecoder().decode(bytes.slice(0, MAX_DISPLAY_BYTES)),
        size: bytes.byteLength,
      };
    },
    staleTime: Infinity,
  });

  if (error) {
    return (
      <ErrorMessage
        error={`Failed to load the message source: ${error.message}`}
      />
    );
  }
  if (!data) return <Skeleton height={160} />;

  return (
    <Stack gap={2}>
      {data.size > MAX_DISPLAY_BYTES && (
        <Text tone="muted">
          Showing the first {formatByteSize(MAX_DISPLAY_BYTES)} of{" "}
          {formatByteSize(data.size)}. Download the .eml file for the rest.
        </Text>
      )}
      <CodeBlock value={data.source} />
    </Stack>
  );
}
