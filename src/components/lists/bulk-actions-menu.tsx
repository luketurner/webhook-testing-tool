import { useState } from "react";
import { ConfirmDialog, IconButton, Menu } from "@/design-system";
import { useBulkActions } from "./use-bulk-actions";

interface BulkActionsMenuProps {
  /** Accessible name of the menu button, e.g. "Request list actions". */
  label: string;
  resource: string;
  noun: string;
  /** Shown in the item labels when known, e.g. "Archive All (3)". */
  count?: number;
  disabled: boolean;
  confirmTitle: string;
  confirmBody: string;
  onArchived?: () => void;
  onDeleted?: () => void;
}

/** The list header menu with "Archive All" and "Delete All" (confirmed). */
export function BulkActionsMenu({
  label,
  resource,
  noun,
  count,
  disabled,
  confirmTitle,
  confirmBody,
  onArchived,
  onDeleted,
}: BulkActionsMenuProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { archiveAll, deleteAll } = useBulkActions({
    resource,
    noun,
    onArchived,
    onDeleted: () => {
      setConfirmOpen(false);
      onDeleted?.();
    },
  });
  const suffix = count === undefined ? "" : ` (${count})`;

  return (
    <>
      <Menu
        trigger={<IconButton label={label} icon="more" />}
        items={[
          {
            label: `Archive All${suffix}`,
            icon: "archive",
            disabled: archiveAll.isPending || disabled,
            onSelect: () => archiveAll.mutate(),
          },
          {
            label: `Delete All${suffix}`,
            icon: "trash",
            danger: true,
            disabled: deleteAll.isPending || disabled,
            onSelect: () => setConfirmOpen(true),
          },
        ]}
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={confirmTitle}
        body={confirmBody}
        confirmLabel="Delete All"
        danger
        loading={deleteAll.isPending}
        onConfirm={() => deleteAll.mutate()}
      />
    </>
  );
}
