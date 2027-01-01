import { useState } from "react";
import { Inline, SegmentedControl, Stack } from "@/design-system";
import { contentEncodingLabel } from "@/util/content-encoding";
import type { KVList } from "@/util/kv-list";
import { PayloadDisplay } from "./payload-display";

interface EncodedPayloadDisplayProps {
  /** Base64 body, decoded if it was sent with a Content-Encoding. */
  content: string;
  /** Base64 body as sent, only when `content` is it decoded. */
  encoded: string | null | undefined;
  /** The headers sent with the body, for its Content-Encoding. */
  headers: KVList<string>;
  /** e.g. "request body"; used in labels and the download name. */
  title: string;
  requestId: string;
  contentType?: string;
}

type Version = "decoded" | "encoded";

/**
 * A request or response body. A body sent compressed can be shown decoded or
 * as sent; the as-sent bytes are binary, so they open in hex.
 */
export function EncodedPayloadDisplay({
  content,
  encoded,
  headers,
  title,
  requestId,
  contentType,
}: EncodedPayloadDisplayProps) {
  const [version, setVersion] = useState<Version>("decoded");

  if (!encoded) {
    return (
      <PayloadDisplay
        content={content}
        title={title}
        requestId={requestId}
        contentType={contentType}
      />
    );
  }

  return (
    <Stack gap="sm">
      <Inline>
        <SegmentedControl<Version>
          aria-label={`${title} version`}
          value={version}
          onChange={setVersion}
          options={[
            { value: "decoded", label: "Decoded" },
            {
              value: "encoded",
              label: `As sent (${contentEncodingLabel(headers)})`,
            },
          ]}
        />
      </Inline>
      {version === "decoded" ? (
        <PayloadDisplay
          key="decoded"
          content={content}
          title={title}
          requestId={requestId}
          contentType={contentType}
        />
      ) : (
        <PayloadDisplay
          key="encoded"
          content={encoded}
          title={`${title} as sent`}
          requestId={requestId}
          initialEncoding="hex"
        />
      )}
    </Stack>
  );
}
