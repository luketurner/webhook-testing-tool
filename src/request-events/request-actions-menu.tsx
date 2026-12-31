import { useState } from "react";
import {
  Archive,
  ArchiveRestore,
  Copy,
  IconButton,
  Link2Off,
  LinkIcon,
  Menu,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Trash2,
} from "@/design-system";
import { CopyRequestDialog } from "./copy-request-dialog";
import { CopyResponseDialog } from "./copy-response-dialog";
import { isSendableMethod } from "@/util/http";
import type { RequestEvent } from "./schema";
import { useRequestActions } from "./use-request-actions";

/** The "Request actions" menu on a request page, and its dialogs. */
export function RequestActionsMenu({ request }: { request: RequestEvent }) {
  const actions = useRequestActions(request.id);
  const [copyRequestOpen, setCopyRequestOpen] = useState(false);
  const [copyResponseOpen, setCopyResponseOpen] = useState(false);
  // WTT can only send, and match handlers on, the methods in HTTP_METHODS.
  const sendable = isSendableMethod(request.request_method);
  const unsendableReason = sendable
    ? undefined
    : `WTT can't send ${request.request_method} requests`;

  return (
    <>
      <Menu
        width={270}
        trigger={<IconButton label="Request actions" icon={MoreHorizontal} />}
        items={[
          {
            label: "Resend request",
            icon: RotateCcw,
            onSelect: () => actions.resend(request),
            disabled: !sendable,
            description: unsendableReason,
          },
          ...(request.type !== "outbound"
            ? [
                {
                  label: "Create handler for request",
                  icon: Plus,
                  onSelect: () => actions.createHandler(request),
                  disabled: !sendable,
                  description: unsendableReason,
                },
              ]
            : []),
          {
            label: request.shared_id ? "Disable sharing" : "Share request",
            icon: request.shared_id ? Link2Off : LinkIcon,
            onSelect: () => actions.share.mutate(!request.shared_id),
            disabled: actions.share.isPending,
          },
          { type: "separator" },
          {
            label: "Copy request as...",
            icon: Copy,
            onSelect: () => setCopyRequestOpen(true),
          },
          {
            label: "Copy response as...",
            icon: Copy,
            onSelect: () => setCopyResponseOpen(true),
          },
          { type: "separator" },
          {
            label: request.archived_timestamp
              ? "Unarchive request"
              : "Archive request",
            icon: request.archived_timestamp ? ArchiveRestore : Archive,
            onSelect: () => actions.archive.mutate(!request.archived_timestamp),
            disabled: actions.archive.isPending,
          },
          {
            label: "Delete request",
            icon: Trash2,
            danger: true,
            onSelect: () => actions.remove.mutate(),
            disabled: actions.remove.isPending,
          },
        ]}
      />
      <CopyRequestDialog
        request={request}
        open={copyRequestOpen}
        onOpenChange={setCopyRequestOpen}
      />
      <CopyResponseDialog
        request={request}
        open={copyResponseOpen}
        onOpenChange={setCopyResponseOpen}
      />
    </>
  );
}
