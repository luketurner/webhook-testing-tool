import { CodeBlock, CopyButton, Dialog } from "@/design-system";
import { responseAsRawHttp } from "./request-snippets";
import type { RequestEvent } from "./schema";

export function CopyResponseDialog({
  request,
  open,
  onOpenChange,
}: {
  request: RequestEvent;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const raw = open ? responseAsRawHttp(request) : "";
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Copy response as raw HTTP"
      size="lg"
    >
      <CodeBlock
        value={raw}
        wrap
        maxHeight
        actions={<CopyButton value={raw} label="Copy" />}
      />
    </Dialog>
  );
}
