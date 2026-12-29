import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "@/design-system";

interface BulkActionsOptions {
  /** API collection, e.g. "requests" for /api/requests. */
  resource: string;
  /** Plural noun for messages, e.g. "requests", "TCP connections". */
  noun: string;
  onArchived?: () => void;
  onDeleted?: () => void;
}

/** "Archive all" and "Delete all" for a list. */
export function useBulkActions({
  resource,
  noun,
  onArchived,
  onDeleted,
}: BulkActionsOptions) {
  const queryClient = useQueryClient();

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
      onArchived?.();
    },
    onError: (error) => {
      toast.error(`Failed to archive all ${noun}: ${error.message}`);
    },
  });

  return { deleteAll, archiveAll };
}
