import { Button, DataTable, Download, StateTag } from "@/design-system";
import { formatByteSize } from "@/util/byte-size";
import type { EmailDetail } from "./schema";

export function AttachmentsTable({ email }: { email: EmailDetail }) {
  return (
    <DataTable
      rows={email.attachments}
      empty="This email has no attachments."
      getKey={(attachment) => attachment.index}
      dense={false}
      columns={[
        {
          key: "name",
          header: "Name",
          render: (attachment) => (
            <>
              {attachment.filename ?? <em>unnamed</em>}{" "}
              {attachment.inline && <StateTag state="inline" />}
            </>
          ),
        },
        {
          key: "type",
          header: "Type",
          mono: true,
          render: (attachment) => attachment.content_type,
        },
        {
          key: "size",
          header: "Size",
          render: (attachment) => formatByteSize(attachment.size),
        },
        {
          key: "download",
          header: "",
          align: "right",
          render: (attachment) => (
            <Button
              size="xs"
              icon={Download}
              href={`/api/emails/${email.id}/attachments/${attachment.index}`}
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
