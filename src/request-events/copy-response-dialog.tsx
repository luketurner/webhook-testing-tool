import { useState } from "react";
import { CodeBlock, CopyButton, Dialog, Stack } from "@/design-system";
import { CopyBodyChoice } from "./copy-body-choice";
import { responseAsRawHttp, type CopyBody } from "./request-snippets";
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
  const [mode, setMode] = useState<CopyBody>("editable");
  const raw = open ? responseAsRawHttp(request, mode) : "";
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Copy response as raw HTTP"
      size="lg"
    >
      <Stack gap="sm">
        {request.response_body_encoded && (
          <CopyBodyChoice
            value={mode}
            onChange={setMode}
            headers={request.response_headers ?? []}
          />
        )}
        <CodeBlock
          value={raw}
          wrap
          maxHeight
          actions={<CopyButton value={raw} label="Copy" />}
        />
      </Stack>
    </Dialog>
  );
}
