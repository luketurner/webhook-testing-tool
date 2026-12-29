import { useState } from "react";
import {
  CodeBlock,
  Dialog,
  IconButton,
  SegmentedControl,
  Select,
  Stack,
  Text,
  toast,
} from "@/design-system";
import { copyToClipboard } from "@/util/clipboard";
import { getExtensionFromMimeType } from "@/util/mime";
import type { KVList } from "@/util/kv-list";
import {
  decodePayload,
  downloadPayload,
  ENCODINGS,
  WRAPPED_ENCODINGS,
} from "./decode-payload";
import { KvTable } from "./kv-table";
import { MultipartParts } from "./multipart-parts";
import { multipartBoundary, parseMultipartData } from "./multipart";
import { usePrettyContent } from "./use-pretty-content";

interface PayloadViewProps {
  /** Base64-encoded bytes. */
  content: string;
  /** e.g. "request body". Used in messages and the download name. */
  title: string;
  requestId: string;
  contentType?: string;
  /** Inside the "Open in modal" dialog: no expand button. */
  isModal?: boolean;
}

function parseFormData(content: string, contentType?: string) {
  if (!contentType?.includes("application/x-www-form-urlencoded")) return null;
  try {
    return Array.from(new URLSearchParams(atob(content)).entries());
  } catch {
    return null;
  }
}

export function PayloadView({
  content,
  title,
  requestId,
  contentType,
  isModal = false,
}: PayloadViewProps) {
  const [encoding, setEncoding] = useState("utf8");
  const [view, setView] = useState<"raw" | "pretty">("raw");
  const [multipartView, setMultipartView] = useState<"parts" | "raw">("parts");
  const [modalOpen, setModalOpen] = useState(false);

  const decoded = decodePayload(content, encoding);
  const { pretty, language, isFormatting } = usePrettyContent(
    decoded,
    contentType,
  );
  const formData: KVList<string> | null = parseFormData(content, contentType);
  const boundary = multipartBoundary(contentType);
  const parts = boundary ? parseMultipartData(decoded, boundary) : null;
  const showParts = parts && multipartView === "parts";
  const hasPretty = !!pretty || isFormatting;

  if (!content) {
    return <Text tone="muted">No {title.toLowerCase()}.</Text>;
  }

  const handleCopy = async () => {
    if (await copyToClipboard(decoded)) {
      toast.success(`${title} copied to clipboard`);
    } else {
      toast.error("Failed to copy to clipboard");
    }
  };

  const handleDownload = () =>
    downloadPayload(
      content,
      contentType,
      `${requestId}-${title.toLowerCase().replace(/\s+/g, "-")}${getExtensionFromMimeType(contentType || "")}`,
    );

  const toolbar = (
    <Stack direction="row" gap={2} align="center" justify="between" wrap>
      <Stack direction="row" gap={2} align="center">
        {showParts ? (
          <Text tone="muted">{parts.length} parts</Text>
        ) : (
          <>
            {hasPretty && (
              <SegmentedControl
                label={`${title} view`}
                value={view}
                onValueChange={(next) => setView(next as "raw" | "pretty")}
                options={[
                  { value: "raw", label: "Raw" },
                  { value: "pretty", label: "Pretty" },
                ]}
              />
            )}
            <Select
              label="Encoding"
              value={encoding}
              onChange={setEncoding}
              options={ENCODINGS}
            />
          </>
        )}
        {parts && (
          <IconButton
            label={showParts ? "View raw body" : "View parts"}
            icon={showParts ? "document" : "box"}
            onClick={() => setMultipartView(showParts ? "raw" : "parts")}
          />
        )}
      </Stack>
      <Stack direction="row" gap={1} align="center">
        <IconButton
          label={`Copy ${title}`}
          icon="duplicate"
          onClick={handleCopy}
        />
        <IconButton label="Download" icon="download" onClick={handleDownload} />
        {!isModal && (
          <IconButton
            label="Open in modal"
            icon="maximize"
            onClick={() => setModalOpen(true)}
          />
        )}
      </Stack>
    </Stack>
  );

  let body;
  if (showParts) {
    body = <MultipartParts parts={parts} />;
  } else if (view === "pretty" && hasPretty) {
    body = isFormatting ? (
      <Text tone="muted">Formatting…</Text>
    ) : (
      <CodeBlock value={pretty ?? ""} language={language} />
    );
  } else {
    body = <CodeBlock value={decoded} wrap={WRAPPED_ENCODINGS.has(encoding)} />;
  }

  return (
    <Stack gap={2}>
      {toolbar}
      {body}
      {formData && (
        <Stack gap={1}>
          <Text weight="semibold">Form data</Text>
          <KvTable entries={formData} />
        </Stack>
      )}
      {!isModal && (
        <Dialog
          open={modalOpen}
          onOpenChange={setModalOpen}
          title={title.charAt(0).toUpperCase() + title.slice(1)}
          size="full"
        >
          <PayloadView
            content={content}
            title={title}
            requestId={requestId}
            contentType={contentType}
            isModal
          />
        </Dialog>
      )}
    </Stack>
  );
}
