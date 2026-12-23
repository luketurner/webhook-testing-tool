import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useServerUrls } from "@/dashboard/hooks";
import type { RequestEvent } from "@/request-events/schema";
import { base64ToBytes } from "@/util/base64";
import { copyToClipboard } from "@/util/clipboard";
import { buildCurlCommand } from "@/util/curl-command";
import { headerNameDisplay } from "@/util/http";
import { toJsLiteral } from "@/util/js-literal";
import { Check, Copy } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

interface CopyRequestModalProps {
  request: RequestEvent;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const CopyRequestModal = ({
  request,
  open,
  onOpenChange,
}: CopyRequestModalProps) => {
  // Called here so the server config is loaded before the dialog is first opened
  const { getFullUrl } = useServerUrls();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl">
        <CopyRequestOptions request={request} getFullUrl={getFullUrl} />
      </DialogContent>
    </Dialog>
  );
};

// Only mounted while the dialog is open, so nothing is built while it's closed
const CopyRequestOptions = ({
  request,
  getFullUrl,
}: {
  request: RequestEvent;
  getFullUrl: (path: string) => string;
}) => {
  const [copiedTab, setCopiedTab] = useState<string | null>(null);

  const requestBody = request.request_body ? atob(request.request_body) : "";
  const headers = request.request_headers || [];
  const queryParams = request.request_query_params || [];

  // Build URL with query parameters
  const buildUrlWithParams = (baseUrl: string) => {
    if (queryParams.length === 0) {
      return baseUrl;
    }
    const url = new URL(baseUrl);
    queryParams.forEach(([key, value]) => {
      url.searchParams.append(key, value);
    });
    return url.toString();
  };

  const baseUrl = getFullUrl(request.request_url);
  const fullUrl = buildUrlWithParams(baseUrl);

  const curlCommand = useMemo(
    () =>
      buildCurlCommand({
        method: request.request_method,
        url: fullUrl,
        headers: request.request_headers || [],
        body: base64ToBytes(request.request_body ?? ""),
      }),
    [request, fullUrl],
  );

  const generateFetchCode = () => {
    const fetchOptions: any = {
      method: request.request_method,
    };

    // Add headers if present
    if (headers.length > 0) {
      fetchOptions.headers = {};
      headers.forEach(([name, value]) => {
        fetchOptions.headers[headerNameDisplay(name)] = value;
      });
    }

    // Add body if present
    if (requestBody && request.request_method !== "GET") {
      fetchOptions.body = requestBody;
    }

    const optionsString = toJsLiteral(fetchOptions, 2);

    return `fetch(${toJsLiteral(fullUrl)}, ${optionsString})
  .then(response => response.text())
  .then(data => console.log(data))
  .catch(error => console.error('Error:', error));`;
  };

  const generateRawRequest = () => {
    const url = new URL(fullUrl);
    let rawRequest = `${request.request_method} ${url.pathname}${url.search} HTTP/1.1\r\n`;

    if (!headers.some(([k, v]) => k.toLowerCase() === "host")) {
      rawRequest += `Host: ${url.host}\r\n`;
    }

    // Add headers
    headers.forEach(([name, value]) => {
      rawRequest += `${headerNameDisplay(name)}: ${value}\r\n`;
    });

    // Add body if present
    if (requestBody) {
      rawRequest += `\r\n${requestBody}`;
    } else {
      rawRequest += "\r\n";
    }

    return rawRequest;
  };

  const handleCopy = async (text: string, tab: string) => {
    if (!(await copyToClipboard(text))) {
      toast.error("Failed to copy to clipboard");
      return;
    }
    setCopiedTab(tab);
    setTimeout(() => setCopiedTab(null), 2000);
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Copy Request As</DialogTitle>
        <DialogDescription>
          Choose a format to copy the request code
        </DialogDescription>
      </DialogHeader>

      <Tabs defaultValue="curl" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="curl">cURL</TabsTrigger>
          <TabsTrigger value="fetch">Fetch (Node.js)</TabsTrigger>
          <TabsTrigger value="raw">Raw</TabsTrigger>
        </TabsList>

        <TabsContent value="curl" className="space-y-2">
          <div className="relative">
            <pre className="whitespace-pre-wrap break-all bg-muted p-4 rounded-lg overflow-x-auto text-sm">
              <code>{curlCommand}</code>
            </pre>
            <Button
              size="sm"
              variant="outline"
              className="absolute top-2 right-2"
              onClick={() => handleCopy(curlCommand, "curl")}
            >
              {copiedTab === "curl" ? (
                <>
                  <Check className="h-4 w-4 mr-1" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-1" />
                  Copy
                </>
              )}
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="fetch" className="space-y-2">
          <div className="relative">
            <pre className="whitespace-pre-wrap break-all bg-muted p-4 rounded-lg overflow-x-auto text-sm">
              <code>{generateFetchCode()}</code>
            </pre>
            <Button
              size="sm"
              variant="outline"
              className="absolute top-2 right-2"
              onClick={() => handleCopy(generateFetchCode(), "fetch")}
            >
              {copiedTab === "fetch" ? (
                <>
                  <Check className="h-4 w-4 mr-1" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-1" />
                  Copy
                </>
              )}
            </Button>
          </div>
        </TabsContent>

        <TabsContent value="raw" className="space-y-2">
          <div className="relative">
            <pre className="whitespace-pre-wrap break-all bg-muted p-4 rounded-lg overflow-x-auto text-sm">
              <code>{generateRawRequest()}</code>
            </pre>
            <Button
              size="sm"
              variant="outline"
              className="absolute top-2 right-2"
              onClick={() => handleCopy(generateRawRequest(), "raw")}
            >
              {copiedTab === "raw" ? (
                <>
                  <Check className="h-4 w-4 mr-1" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4 mr-1" />
                  Copy
                </>
              )}
            </Button>
          </div>
        </TabsContent>
      </Tabs>
    </>
  );
};
