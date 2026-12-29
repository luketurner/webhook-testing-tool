import { Download } from "lucide-react";
import {
  Button,
  DataTable,
  EmptyState,
  Row,
  StateTag,
  Text,
} from "@/design-system";
import { formatByteSize } from "@/util/byte-size";
import type { EmailDetail } from "./schema";

export function AttachmentsTable({ email }: { email: EmailDetail }) {
  if (email.attachments.length === 0) {
    return <EmptyState title="This email has no attachments." />;
  }

  return (
    <DataTable
      label="Attachments"
      rows={email.attachments}
      getKey={(a) => String(a.index)}
      columns={[
        {
          id: "name",
          label: "Name",
          render: (a) => (
            <Row gap={2} wrap>
              {a.filename ?? (
                <Text as="span" tone="muted">
                  <em>unnamed</em>
                </Text>
              )}
              {a.inline && <StateTag state="inline" />}
            </Row>
          ),
        },
        {
          id: "type",
          label: "Type",
          mono: true,
          render: (a) => a.content_type,
        },
        {
          id: "size",
          label: "Size",
          shrink: true,
          render: (a) => formatByteSize(a.size),
        },
        {
          id: "download",
          label: "Download",
          shrink: true,
          align: "end",
          render: (a) => (
            <Button
              size="sm"
              icon={Download}
              href={`/api/emails/${email.id}/attachments/${a.index}`}
              download
            >
              Download
            </Button>
          ),
        },
      ]}
    />
  );
}
