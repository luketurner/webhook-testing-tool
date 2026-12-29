import { useState } from "react";
import { IconButton, Menu, type MenuEntry } from "@/design-system";
import type { RequestEvent } from "@/request-events/schema";
import { CopyRequestDialog } from "./copy-request-dialog";
import { CopyResponseDialog } from "./copy-response-dialog";
import { useRequestActions } from "./use-request-actions";

export function RequestActionsMenu({ request }: { request: RequestEvent }) {
  const actions = useRequestActions(request.id);
  const [copyRequestOpen, setCopyRequestOpen] = useState(false);
  const [copyResponseOpen, setCopyResponseOpen] = useState(false);

  const items: MenuEntry[] = [
    {
      label: "Resend request",
      icon: "refresh",
      onSelect: () => actions.resend(request),
    },
    ...(request.type !== "outbound"
      ? [
          {
            label: "Create handler for request",
            icon: "plus" as const,
            onSelect: () => actions.createHandler(request),
          },
        ]
      : []),
    request.shared_id
      ? {
          label: "Disable sharing",
          icon: "disable",
          disabled: actions.share.isPending,
          onSelect: () => actions.share.mutate(false),
        }
      : {
          label: "Share request",
          icon: "link",
          disabled: actions.share.isPending,
          onSelect: () => actions.share.mutate(true),
        },
    { divider: true },
    {
      label: "Copy request as...",
      icon: "duplicate",
      onSelect: () => setCopyRequestOpen(true),
    },
    {
      label: "Copy response as...",
      icon: "duplicate",
      onSelect: () => setCopyResponseOpen(true),
    },
    { divider: true },
    {
      label: "Archive request",
      icon: "archive",
      disabled: actions.archive.isPending,
      onSelect: () => actions.archive.mutate(),
    },
    {
      label: "Delete request",
      icon: "trash",
      danger: true,
      disabled: actions.remove.isPending,
      onSelect: () => actions.remove.mutate(),
    },
  ];

  return (
    <>
      <Menu
        trigger={<IconButton label="Request actions" icon="more" />}
        items={items}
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
