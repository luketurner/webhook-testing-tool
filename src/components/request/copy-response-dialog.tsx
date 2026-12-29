import { CodeBlock, CopyButton, Dialog } from "@/design-system";
import type { RequestEvent } from "@/request-events/schema";
import { responseAsRawHttp } from "./request-formats";

interface CopyResponseDialogProps {
  request: RequestEvent;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CopyResponseDialog({
  request,
  open,
  onOpenChange,
}: CopyResponseDialogProps) {
  const raw = open ? responseAsRawHttp(request) : "";
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Copy response as raw HTTP"
      description="Copy the response in raw HTTP format"
      size="large"
    >
      <CodeBlock
        value={raw}
        wrap
        actions={<CopyButton value={raw} label="response" showText />}
      />
    </Dialog>
  );
}
