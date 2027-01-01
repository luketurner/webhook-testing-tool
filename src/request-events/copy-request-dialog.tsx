import { useMemo, useState } from "react";
import { CodeBlock, CopyButton, Dialog, Stack, Tabs } from "@/design-system";
import { useServerUrls } from "@/dashboard/hooks";
import { CopyBodyChoice } from "./copy-body-choice";
import {
  type CopyBody,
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
  const [mode, setMode] = useState<CopyBody>("editable");
  const snippets = useMemo(
    () => ({
      curl: requestAsCurl(request, fullUrl, mode),
      fetch: requestAsFetch(request, fullUrl, mode),
      raw: requestAsRawHttp(request, fullUrl, mode),
    }),
    [request, fullUrl, mode],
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
    <Stack gap="sm">
      {request.request_body_encoded && (
        <CopyBodyChoice
          value={mode}
          onChange={setMode}
          headers={request.request_headers}
        />
      )}
      <Tabs
        items={[
          tab("curl", "cURL"),
          tab("fetch", "Fetch (Node.js)"),
          tab("raw", "Raw HTTP"),
        ]}
      />
    </Stack>
  );
}
