import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Copy,
  Link,
  Link2Off,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Trash,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { IconButton, Menu, toast, type MenuEntry } from "@/design-system";
import { useSendRequest } from "@/dashboard/hooks";
import type { RequestEvent } from "@/request-events/schema";
import { copyToClipboard } from "@/util/clipboard";
import { requestEventToHandlerRequest } from "@/webhook-server/schema";
import { CopyRequestDialog } from "./copy-request-dialog";
import { CopyResponseDialog } from "./copy-response-dialog";

async function postOrThrow(url: string, init: RequestInit, message: string) {
  const response = await fetch(url, init);
  if (!response.ok) throw new Error(message);
  return response;
}

/** The "Request actions" menu on a request page, with its dialogs. */
export function RequestActionsMenu({ request }: { request: RequestEvent }) {
  const id = request.id;
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const sendRequest = useSendRequest();
  const [copyRequestOpen, setCopyRequestOpen] = useState(false);
  const [copyResponseOpen, setCopyResponseOpen] = useState(false);

  const shareRequest = useMutation({
    mutationFn: async (enable: boolean) => {
      const response = await postOrThrow(
        `/api/requests/${id}/share`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ enable }),
        },
        "Failed to update sharing",
      );
      return response.json();
    },
    onSuccess: async (data) => {
      queryClient.invalidateQueries({ queryKey: ["requests", id] });
      if (!data.shared) {
        toast.success("Sharing disabled");
        return;
      }
      const fullUrl = `${window.location.origin}/#${data.shareUrl}`;
      // The execCommand fallback needs transient user activation, which has
      // expired by the time this runs, so show the link if copying fails.
      if (await copyToClipboard(fullUrl)) {
        toast.success("Share link copied to clipboard!");
      } else {
        toast.success("Share link created", { description: fullUrl });
      }
    },
    onError: () => toast.error("Failed to update sharing"),
  });

  const archiveRequest = useMutation({
    mutationFn: async () =>
      (
        await postOrThrow(
          `/api/requests/${id}/archive`,
          { method: "POST" },
          "Failed to archive request",
        )
      ).json(),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["requests", id] });
      toast.success("Request archived");
    },
    onError: () => toast.error("Failed to archive request"),
  });

  const deleteRequest = useMutation({
    mutationFn: () =>
      postOrThrow(
        `/api/requests/${id}`,
        { method: "DELETE" },
        "Failed to delete request",
      ),
    onSuccess: () => {
      toast.success("Request deleted");
      navigate("/");
    },
    onError: () => toast.error("Failed to delete request"),
  });

  const handleCreateHandler = () => {
    const params = new URLSearchParams();
    params.set("method", request.request_method);
    params.set("path", request.request_url);
    navigate(`/handlers/new?${params.toString()}`);
  };

  const items: MenuEntry[] = [
    {
      label: "Resend request",
      icon: RotateCcw,
      onSelect: () => sendRequest.mutate(requestEventToHandlerRequest(request)),
    },
    ...(request.type !== "outbound"
      ? [
          {
            label: "Create handler for request",
            icon: Plus,
            onSelect: handleCreateHandler,
          },
        ]
      : []),
    {
      label: request.shared_id ? "Disable sharing" : "Share request",
      icon: request.shared_id ? Link2Off : Link,
      onSelect: () => shareRequest.mutate(!request.shared_id),
      disabled: shareRequest.isPending,
    },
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
      label: "Archive request",
      icon: Archive,
      onSelect: () => archiveRequest.mutate(),
      disabled: archiveRequest.isPending,
    },
    {
      label: "Delete request",
      icon: Trash,
      danger: true,
      onSelect: () => deleteRequest.mutate(),
      disabled: deleteRequest.isPending,
    },
  ];

  return (
    <>
      <Menu
        trigger={
          <IconButton
            label="Request actions"
            icon={MoreHorizontal}
            variant="secondary"
          />
        }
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
