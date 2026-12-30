import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { toast } from "@/design-system";
import { useSendRequest } from "@/dashboard/hooks";
import { copyToClipboard } from "@/util/clipboard";
import { requestEventToHandlerRequest } from "@/webhook-server/schema";
import type { RequestEvent } from "./schema";

/** Resend, share, archive, delete and "create handler" for one request. */
export function useRequestActions(id: string | undefined) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const sendRequest = useSendRequest();

  const share = useMutation({
    mutationFn: async (enable: boolean) => {
      const response = await fetch(`/api/requests/${id}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enable }),
      });
      if (!response.ok) throw new Error("Failed to update sharing");
      return response.json();
    },
    onSuccess: async (data) => {
      queryClient.invalidateQueries({ queryKey: ["requests", id] });
      if (data.shared) {
        const fullUrl = `${window.location.origin}/#${data.shareUrl}`;
        // The execCommand fallback needs transient user activation, which has
        // expired by the time this runs, so show the link if copying fails.
        if (await copyToClipboard(fullUrl)) {
          toast.success("Share link copied to clipboard");
        } else {
          toast.success("Share link created", { description: fullUrl });
        }
      } else {
        toast.success("Sharing disabled");
      }
    },
    onError: () => toast.error("Failed to update sharing"),
  });

  // Archiving uses PATCH /api/requests/:id; a null timestamp unarchives.
  const archive = useMutation({
    mutationFn: async (archive: boolean) => {
      const response = await fetch(`/api/requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          archived_timestamp: archive ? Date.now() : null,
        }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return archive;
    },
    onSuccess: (archived) => {
      // Refresh the detail page and every request list.
      queryClient.invalidateQueries({ queryKey: ["requests"] });
      toast.success(archived ? "Request archived" : "Request unarchived");
    },
    onError: (e, archive) =>
      toast.error(
        `Failed to ${archive ? "archive" : "unarchive"} request: ${e.message}`,
      ),
  });

  const remove = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/requests/${id}`, { method: "DELETE" });
      if (!response.ok) throw new Error("Failed to delete request");
    },
    onSuccess: () => {
      toast.success("Request deleted");
      navigate("/");
    },
    onError: () => toast.error("Failed to delete request"),
  });

  // The body as sent, so that it matches the recorded Content-Encoding.
  const resend = (request: RequestEvent) =>
    sendRequest.mutate({
      ...requestEventToHandlerRequest(request),
      body: request.request_body_encoded ?? request.request_body,
    });

  const createHandler = (request: RequestEvent) => {
    const params = new URLSearchParams();
    params.set("method", request.request_method);
    params.set("path", request.request_url);
    navigate(`/handlers/new?${params.toString()}`);
  };

  return { share, archive, remove, resend, createHandler };
}
