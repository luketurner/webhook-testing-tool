import { Archive, MoreVertical, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog, IconButton, Menu } from "@/design-system";
import { useBulkActions, type BulkActionsOptions } from "./use-bulk-actions";

export interface ListActionsMenuProps extends Omit<
  BulkActionsOptions,
  "onDeleted"
> {
  /** Accessible name of the menu button, e.g. "Request list actions". */
  label: string;
  /** Title of the delete confirmation, e.g. "Delete All Requests". */
  deleteTitle: string;
  deleteBody: string;
  /** Number of active items, shown in the menu; omit to hide it. */
  count?: number;
  /** Whether there is anything to act on. */
  hasItems: boolean;
}

/** The ⋮ menu of a list pane: archive all, delete all (with confirmation). */
export function ListActionsMenu({
  label,
  deleteTitle,
  deleteBody,
  count,
  hasItems,
  ...options
}: ListActionsMenuProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { deleteAll, archiveAll } = useBulkActions({
    ...options,
    onDeleted: () => setConfirmOpen(false),
  });
  const suffix = count === undefined ? "" : ` (${count})`;

  return (
    <>
      <Menu
        trigger={<IconButton label={label} icon={MoreVertical} />}
        items={[
          {
            label: `Archive All${suffix}`,
            icon: Archive,
            onSelect: () => archiveAll.mutate(),
            disabled: archiveAll.isPending || !hasItems,
          },
          {
            label: `Delete All${suffix}`,
            icon: Trash2,
            danger: true,
            onSelect: () => setConfirmOpen(true),
            disabled: deleteAll.isPending || !hasItems,
          },
        ]}
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={deleteTitle}
        body={deleteBody}
        confirmLabel="Delete All"
        danger
        pending={deleteAll.isPending}
        onConfirm={() => deleteAll.mutate()}
      />
    </>
  );
}
