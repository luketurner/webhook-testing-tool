import { useQuery } from "@tanstack/react-query";
import { Skeleton } from "@/components/ui/skeleton";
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
      <p className="text-sm text-red-600">
        Failed to load the message source: {error.message}
      </p>
    );
  }
  if (!data) return <Skeleton className="h-40 w-full" />;

  return (
    <div className="space-y-2">
      {data.size > MAX_DISPLAY_BYTES && (
        <p className="text-sm text-muted-foreground">
          Showing the first {formatByteSize(MAX_DISPLAY_BYTES)} of{" "}
          {formatByteSize(data.size)}. Download the .eml file for the rest.
        </p>
      )}
      <pre className="overflow-x-auto rounded bg-muted p-2 text-sm">
        <code>{data.source}</code>
      </pre>
    </div>
  );
}
