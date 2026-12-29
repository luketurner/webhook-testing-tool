import { FileText, Package } from "lucide-react";
import { useState } from "react";
import {
  Button,
  CodeBlock,
  Dialog,
  Row,
  Section,
  SegmentedControl,
  Select,
  Stack,
  Text,
} from "@/design-system";
import { NameValueTable } from "@/components/request/name-value-table";
import type { KVList } from "@/util/kv-list";
import { decodePayload, ENCODINGS, WRAPPED_ENCODINGS } from "./decode-payload";
import { tryParseMultipart } from "./multipart";
import { MultipartParts } from "./multipart-parts";
import { PayloadActions } from "./payload-actions";
import { usePrettyContent } from "./use-pretty-content";

interface PayloadDisplayProps {
  /** Base64 body. */
  content: string;
  title: string;
  requestId: string;
  contentType?: string;
  isModal?: boolean;
}

function parseFormData(content: string, contentType?: string) {
  if (!contentType?.includes("application/x-www-form-urlencoded")) return null;
  try {
    return Array.from(
      new URLSearchParams(atob(content)).entries(),
    ) as KVList<string>;
  } catch {
    return null;
  }
}

/** A request, response or TCP body with views, encodings and actions. */
export function PayloadDisplay({
  content,
  title,
  requestId,
  contentType,
  isModal = false,
}: PayloadDisplayProps) {
  const [encoding, setEncoding] = useState("utf8");
  const [view, setView] = useState("raw");
  const [multipartView, setMultipartView] = useState<"parts" | "raw">("parts");
  const [modalOpen, setModalOpen] = useState(false);

  const decoded = decodePayload(content, encoding);
  const { pretty, language, isFormatting } = usePrettyContent(
    decoded,
    contentType,
  );
  const formData = parseFormData(content, contentType);
  const multipart = tryParseMultipart(decoded, contentType);

  if (!content) {
    return (
      <Text tone="muted">
        <em>No {title.toLowerCase()}.</em>
      </Text>
    );
  }

  const actions = (
    <PayloadActions
      content={content}
      decoded={decoded}
      title={title}
      requestId={requestId}
      contentType={contentType}
      onExpand={isModal ? undefined : () => setModalOpen(true)}
    />
  );
  const hasPretty = !!pretty || isFormatting;
  const showPretty = view === "pretty" && hasPretty;

  const body =
    multipart && multipartView === "parts" ? (
      <Stack gap={4}>
        <Row justify="between" gap={4}>
          <Row gap={3}>
            <Text weight="semibold">
              Multipart Data ({multipart.length} parts)
            </Text>
            <Button
              size="sm"
              icon={FileText}
              onPress={() => setMultipartView("raw")}
            >
              View Raw
            </Button>
          </Row>
          {actions}
        </Row>
        <MultipartParts parts={multipart} />
      </Stack>
    ) : (
      <Stack gap={3}>
        <Row justify="between" gap={4} wrap>
          <Row gap={2} wrap>
            {hasPretty && (
              <SegmentedControl
                label={`${title} view`}
                value={showPretty ? "pretty" : "raw"}
                onChange={setView}
                options={[
                  { value: "raw", label: "Raw" },
                  { value: "pretty", label: "Pretty" },
                ]}
              />
            )}
            <Select
              aria-label={`${title} encoding`}
              value={encoding}
              onChange={setEncoding}
              options={ENCODINGS}
              width="auto"
              size="sm"
            />
            {multipart && (
              <Button
                size="sm"
                icon={Package}
                onPress={() => setMultipartView("parts")}
              >
                View Parts
              </Button>
            )}
          </Row>
          {actions}
        </Row>
        {showPretty ? (
          isFormatting ? (
            <Text tone="muted">Formatting...</Text>
          ) : pretty ? (
            <CodeBlock value={pretty} language={language} />
          ) : (
            <Text tone="muted">Unable to format content</Text>
          )
        ) : (
          <CodeBlock value={decoded} wrap={WRAPPED_ENCODINGS.has(encoding)} />
        )}
        {formData && (
          <Section title="Form Data" level="minor">
            <NameValueTable label="Form Data" pairs={formData} />
          </Section>
        )}
      </Stack>
    );

  return (
    <>
      {body}
      {!isModal && (
        <Dialog
          open={modalOpen}
          onOpenChange={setModalOpen}
          title={title}
          size="xl"
        >
          <PayloadDisplay
            content={content}
            title={title}
            requestId={requestId}
            contentType={contentType}
            isModal
          />
        </Dialog>
      )}
    </>
  );
}
