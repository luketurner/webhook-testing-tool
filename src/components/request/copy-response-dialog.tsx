import { CodeBlock, CopyButton, Dialog } from "@/design-system";
import type { RequestEvent } from "@/request-events/schema";
import { headerNameDisplay } from "@/util/http";

interface CopyResponseDialogProps {
  request: RequestEvent;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function buildRawResponse(request: RequestEvent) {
  const body = request.response_body ? atob(request.response_body) : "";
  let raw = `HTTP/1.1 ${request.response_status || 200} ${
    request.response_status_message || "OK"
  }\r\n`;
  (request.response_headers || []).forEach(([name, value]) => {
    raw += `${headerNameDisplay(name)}: ${value}\r\n`;
  });
  return raw + (body ? `\r\n${body}` : "\r\n");
}

export function CopyResponseDialog({
  request,
  open,
  onOpenChange,
}: CopyResponseDialogProps) {
  const raw = open ? buildRawResponse(request) : "";
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Copy Response As Raw HTTP"
      description="Copy the response in raw HTTP format"
      size="lg"
    >
      <CodeBlock
        value={raw}
        wrap
        actions={<CopyButton value={raw} label="Copy" />}
      />
    </Dialog>
  );
}
