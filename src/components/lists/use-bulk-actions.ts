import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { toast } from "@/design-system";

export interface BulkActionsOptions {
  /** API collection and query key, e.g. "requests". */
  resource: "requests" | "tcp-connections" | "emails";
  /** Plural noun for messages, e.g. "TCP connections". */
  noun: string;
  /** Go to the home page after this action succeeds. */
  navigateHomeAfter: "archive" | "delete";
  onDeleted?: () => void;
}

/** "Archive all" and "Delete all" for a list pane. */
export function useBulkActions({
  resource,
  noun,
  navigateHomeAfter,
  onDeleted,
}: BulkActionsOptions) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const deleteAll = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/${resource}`, { method: "DELETE" });
      if (!response.ok) throw new Error(`Failed to delete all ${noun}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [resource] });
      toast.success(`All ${noun} deleted`);
      onDeleted?.();
      if (navigateHomeAfter === "delete") navigate("/");
    },
    onError: (error) => {
      toast.error(`Failed to delete all ${noun}: ${error.message}`);
    },
  });

  const archiveAll = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/${resource}/bulk-archive`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [], archived_timestamp: Date.now() }),
      });
      if (!response.ok) throw new Error(`Failed to archive all ${noun}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [resource] });
      toast.success(`All ${noun} archived`);
      if (navigateHomeAfter === "archive") navigate("/");
    },
    onError: (error) => {
      toast.error(`Failed to archive all ${noun}: ${error.message}`);
    },
  });

  return { deleteAll, archiveAll };
}
