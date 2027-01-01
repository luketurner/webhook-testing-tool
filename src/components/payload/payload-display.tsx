import { useState } from "react";
import {
  CodeBlock,
  CopyButton,
  Dialog,
  Download,
  IconButton,
  Inline,
  Maximize2,
  PairTable,
  SegmentedControl,
  Section,
  Select,
  Stack,
  Text,
} from "@/design-system";
import { decodePayload, ENCODINGS, formFieldsFor } from "./decode-payload";
import { downloadPayload } from "./download-payload";
import { MultipartParts } from "./multipart-parts";
import { multipartPartsFor } from "./parse-multipart";
import { usePrettyPayload } from "./use-pretty-payload";

interface PayloadDisplayProps {
  /** Base64 payload bytes. */
  content: string;
  /** e.g. "request body"; used in labels and the download name. */
  title: string;
  /** Prefix of the downloaded file name. */
  requestId: string;
  contentType?: string;
  /** The encoding shown first, e.g. "hex". Defaults to UTF-8. */
  initialEncoding?: string;
  isModal?: boolean;
}

type View = "raw" | "pretty" | "parts";

/** A request/response/TCP payload with view, encoding and file actions. */
export function PayloadDisplay({
  content,
  title,
  requestId,
  contentType,
  initialEncoding = "utf8",
  isModal = false,
}: PayloadDisplayProps) {
  const [encoding, setEncoding] = useState(initialEncoding);
  const [modalOpen, setModalOpen] = useState(false);
  const decoded = decodePayload(content, encoding);
  const { pretty, language, isFormatting } = usePrettyPayload(
    decoded,
    contentType,
  );
  const parts = multipartPartsFor(contentType, decoded);
  const formFields = formFieldsFor(contentType, content);
  const [view, setView] = useState<View>(parts ? "parts" : "raw");

  if (!content) {
    return <Text muted>No {title.toLowerCase()}.</Text>;
  }

  const views: { value: View; label: string }[] = [
    { value: "raw", label: "Raw" },
    ...(pretty || isFormatting
      ? [{ value: "pretty" as const, label: "Pretty" }]
      : []),
    ...(parts ? [{ value: "parts" as const, label: "Parts" }] : []),
  ];
  const activeView = views.some((v) => v.value === view) ? view : "raw";

  return (
    <Stack gap="sm">
      <Inline justify="space-between">
        <Inline gap="sm">
          {views.length > 1 && (
            <SegmentedControl<View>
              aria-label={`${title} view`}
              value={activeView}
              onChange={setView}
              options={views}
            />
          )}
          {activeView !== "parts" && (
            <Select
              aria-label="Encoding"
              size="xs"
              width={110}
              value={encoding}
              onChange={setEncoding}
              options={ENCODINGS}
            />
          )}
        </Inline>
        <Inline gap="xs">
          <CopyButton value={decoded} successMessage={`${title} copied`} />
          <IconButton
            label="Download"
            icon={Download}
            bordered
            onClick={() =>
              downloadPayload({
                content,
                contentType,
                fileStem: `${requestId}-${title.toLowerCase().replace(/\s+/g, "-")}`,
              })
            }
          />
          {!isModal && (
            <IconButton
              label="Open in modal"
              icon={Maximize2}
              bordered
              onClick={() => setModalOpen(true)}
            />
          )}
        </Inline>
      </Inline>

      {activeView === "parts" && parts ? (
        <MultipartParts parts={parts} />
      ) : activeView === "pretty" ? (
        isFormatting || !pretty ? (
          <Text muted>
            {isFormatting ? "Formatting…" : "Unable to format content"}
          </Text>
        ) : (
          <CodeBlock value={pretty} language={language} maxHeight={!isModal} />
        )
      ) : (
        <CodeBlock value={decoded} wrap maxHeight={!isModal} />
      )}

      {formFields && (
        <Section title="Form data">
          <PairTable pairs={formFields} />
        </Section>
      )}

      {!isModal && (
        <Dialog
          open={modalOpen}
          onOpenChange={setModalOpen}
          title={title[0].toUpperCase() + title.slice(1)}
          size="xl"
        >
          <PayloadDisplay
            content={content}
            title={title}
            requestId={requestId}
            contentType={contentType}
            initialEncoding={encoding}
            isModal
          />
        </Dialog>
      )}
    </Stack>
  );
}
