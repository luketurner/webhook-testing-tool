import { useMemo } from "react";
import { CodeBlock, CopyButton, Dialog, Tabs } from "@/design-system";
import { useServerUrls } from "@/dashboard/hooks";
import {
  requestAsCurl,
  requestAsFetch,
  requestAsRawHttp,
  requestFullUrl,
} from "./request-snippets";
import type { RequestEvent } from "./schema";

interface CopyRequestDialogProps {
  request: RequestEvent;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CopyRequestDialog({
  request,
  open,
  onOpenChange,
}: CopyRequestDialogProps) {
  // Called here so the server config is loaded before the dialog first opens
  const { getFullUrl } = useServerUrls();
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Copy request as"
      size="lg"
    >
      {open && (
        <CopyRequestOptions
          request={request}
          fullUrl={requestFullUrl(request, getFullUrl(request.request_url))}
        />
      )}
    </Dialog>
  );
}

// Only mounted while the dialog is open, so nothing is built while it's closed
function CopyRequestOptions({
  request,
  fullUrl,
}: {
  request: RequestEvent;
  fullUrl: string;
}) {
  const snippets = useMemo(
    () => ({
      curl: requestAsCurl(request, fullUrl),
      fetch: requestAsFetch(request, fullUrl),
      raw: requestAsRawHttp(request, fullUrl),
    }),
    [request, fullUrl],
  );
  const tab = (value: keyof typeof snippets, label: string) => ({
    value,
    label,
    content: (
      <CodeBlock
        value={snippets[value]}
        wrap
        maxHeight
        actions={<CopyButton value={snippets[value]} label="Copy" />}
      />
    ),
  });
  return (
    <Tabs
      items={[
        tab("curl", "cURL"),
        tab("fetch", "Fetch (Node.js)"),
        tab("raw", "Raw HTTP"),
      ]}
    />
  );
}
