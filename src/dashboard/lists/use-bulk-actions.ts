import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router";
import { toast } from "@/design-system";

interface BulkActionsOptions {
  /** API collection, e.g. "requests" or "tcp-connections". */
  resource: string;
  /** Plural noun used in messages, e.g. "requests" or "TCP connections". */
  noun: string;
  /** Query key prefix to refresh afterwards. */
  queryKey: string;
  /** Navigate home after archiving all (the open item may disappear). */
  homeAfterArchive?: boolean;
  /** Navigate home after deleting all. */
  homeAfterDelete?: boolean;
}

/** Archive-all and delete-all for a list pane, plus the confirm state. */
export function useBulkActions({
  resource,
  noun,
  queryKey,
  homeAfterArchive,
  homeAfterDelete,
}: BulkActionsOptions) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const deleteAll = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/${resource}`, { method: "DELETE" });
      if (!response.ok) throw new Error(`Failed to delete all ${noun}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [queryKey] });
      toast.success(`All ${noun} deleted`);
      setConfirmDeleteOpen(false);
      if (homeAfterDelete) navigate("/");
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
      queryClient.invalidateQueries({ queryKey: [queryKey] });
      toast.success(`All ${noun} archived`);
      if (homeAfterArchive) navigate("/");
    },
    onError: (error) => {
      toast.error(`Failed to archive all ${noun}: ${error.message}`);
    },
  });

  return { deleteAll, archiveAll, confirmDeleteOpen, setConfirmDeleteOpen };
}
