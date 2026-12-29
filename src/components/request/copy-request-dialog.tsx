import { useMemo } from "react";
import { CodeBlock, CopyButton, Dialog, Tabs } from "@/design-system";
import { useServerUrls } from "@/dashboard/hooks";
import type { RequestEvent } from "@/request-events/schema";
import {
  requestAsCurl,
  requestAsFetch,
  requestAsRawHttp,
  requestUrl,
} from "./request-formats";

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
      description="Choose a format to copy the request code"
      size="large"
    >
      {open && (
        <CopyRequestFormats
          request={request}
          url={requestUrl(request, getFullUrl(request.request_url))}
        />
      )}
    </Dialog>
  );
}

// Only mounted while the dialog is open, so nothing is built while it's closed
function CopyRequestFormats({
  request,
  url,
}: {
  request: RequestEvent;
  url: string;
}) {
  const formats = useMemo(
    () => [
      { value: "curl", label: "cURL", code: requestAsCurl(request, url) },
      {
        value: "fetch",
        label: "Fetch (Node.js)",
        code: requestAsFetch(request, url),
      },
      { value: "raw", label: "Raw", code: requestAsRawHttp(request, url) },
    ],
    [request, url],
  );

  return (
    <Tabs
      label="Format"
      items={formats.map(({ value, label, code }) => ({
        value,
        label,
        content: (
          <CodeBlock
            value={code}
            wrap
            actions={<CopyButton value={code} label={label} showText />}
          />
        ),
      }))}
    />
  );
}
