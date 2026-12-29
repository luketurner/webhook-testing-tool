import { Button, DataTable, EmptyState, StateTag, Text } from "@/design-system";
import { formatByteSize } from "@/util/byte-size";
import type { EmailDetail } from "./schema";

export function AttachmentsTable({ email }: { email: EmailDetail }) {
  return (
    <DataTable
      rows={email.attachments}
      getRowKey={(a) => a.index}
      empty={<EmptyState title="This email has no attachments." />}
      columns={[
        {
          key: "name",
          header: "Name",
          render: (a) => (
            <>
              {a.filename ?? <Text tone="muted">unnamed</Text>}{" "}
              {a.inline && <StateTag state="inline" />}
            </>
          ),
        },
        {
          key: "type",
          header: "Type",
          mono: true,
          render: (a) => a.content_type,
        },
        {
          key: "size",
          header: "Size",
          width: "90px",
          render: (a) => formatByteSize(a.size),
        },
        {
          key: "download",
          header: "",
          width: "120px",
          align: "right",
          render: (a) => (
            <Button
              icon="download"
              variant="subtle"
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
