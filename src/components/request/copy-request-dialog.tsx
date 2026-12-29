import { useMemo } from "react";
import { CodeBlock, CopyButton, Dialog, Tabs } from "@/design-system";
import { useServerUrls } from "@/dashboard/hooks";
import type { RequestEvent } from "@/request-events/schema";
import { base64ToBytes } from "@/util/base64";
import { buildCurlCommand } from "@/util/curl-command";
import { headerNameDisplay } from "@/util/http";
import { toJsLiteral } from "@/util/js-literal";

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
      title="Copy Request As"
      description="Choose a format to copy the request code"
      size="lg"
    >
      {open && <CopyRequestOptions request={request} getFullUrl={getFullUrl} />}
    </Dialog>
  );
}

function buildFetchCode(request: RequestEvent, fullUrl: string, body: string) {
  const headers = request.request_headers || [];
  const options: {
    method: string;
    headers?: Record<string, string>;
    body?: string;
  } = { method: request.request_method };
  if (headers.length > 0) {
    options.headers = Object.fromEntries(
      headers.map(([name, value]) => [headerNameDisplay(name), value]),
    );
  }
  if (body && request.request_method !== "GET") options.body = body;

  return `fetch(${toJsLiteral(fullUrl)}, ${toJsLiteral(options, 2)})
  .then(response => response.text())
  .then(data => console.log(data))
  .catch(error => console.error('Error:', error));`;
}

function buildRawRequest(request: RequestEvent, fullUrl: string, body: string) {
  const headers = request.request_headers || [];
  const url = new URL(fullUrl);
  let raw = `${request.request_method} ${url.pathname}${url.search} HTTP/1.1\r\n`;
  if (!headers.some(([k]) => k.toLowerCase() === "host")) {
    raw += `Host: ${url.host}\r\n`;
  }
  headers.forEach(([name, value]) => {
    raw += `${headerNameDisplay(name)}: ${value}\r\n`;
  });
  return raw + (body ? `\r\n${body}` : "\r\n");
}

// Only mounted while the dialog is open, so nothing is built while it's closed
function CopyRequestOptions({
  request,
  getFullUrl,
}: {
  request: RequestEvent;
  getFullUrl: (path: string) => string;
}) {
  const body = request.request_body ? atob(request.request_body) : "";
  const queryParams = request.request_query_params || [];

  const fullUrl = useMemo(() => {
    const base = getFullUrl(request.request_url);
    if (queryParams.length === 0) return base;
    const url = new URL(base);
    queryParams.forEach(([key, value]) => url.searchParams.append(key, value));
    return url.toString();
  }, [getFullUrl, request.request_url, queryParams]);

  const formats = useMemo(
    () => [
      {
        value: "curl",
        label: "cURL",
        code: buildCurlCommand({
          method: request.request_method,
          url: fullUrl,
          headers: request.request_headers || [],
          body: base64ToBytes(request.request_body ?? ""),
        }),
      },
      {
        value: "fetch",
        label: "Fetch (Node.js)",
        code: buildFetchCode(request, fullUrl, body),
      },
      {
        value: "raw",
        label: "Raw",
        code: buildRawRequest(request, fullUrl, body),
      },
    ],
    [request, fullUrl, body],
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
            actions={<CopyButton value={code} label="Copy" />}
          />
        ),
      }))}
    />
  );
}
