import {
  Archive,
  ConfirmDialog,
  IconButton,
  Menu,
  MoreVertical,
  Trash2,
} from "@/design-system";
import type { useBulkActions } from "./use-bulk-actions";

interface BulkActionsMenuProps {
  /** Accessible name of the trigger, e.g. "Request list actions". */
  label: string;
  /** e.g. "Delete All Requests". */
  confirmTitle: string;
  confirmBody: string;
  /** Number of active items; shown in the menu when given. */
  count?: number;
  disabled: boolean;
  actions: ReturnType<typeof useBulkActions>;
}

/** The "..." menu of a list pane with Archive All / Delete All. */
export function BulkActionsMenu({
  label,
  confirmTitle,
  confirmBody,
  count,
  disabled,
  actions,
}: BulkActionsMenuProps) {
  const suffix = count === undefined ? "" : ` (${count})`;
  return (
    <>
      <Menu
        trigger={<IconButton label={label} icon={MoreVertical} />}
        items={[
          {
            label: `Archive All${suffix}`,
            icon: Archive,
            onSelect: () => actions.archiveAll.mutate(),
            disabled: disabled || actions.archiveAll.isPending,
          },
          {
            label: `Delete All${suffix}`,
            icon: Trash2,
            danger: true,
            onSelect: () => actions.setConfirmDeleteOpen(true),
            disabled: disabled || actions.deleteAll.isPending,
          },
        ]}
      />
      <ConfirmDialog
        open={actions.confirmDeleteOpen}
        onOpenChange={actions.setConfirmDeleteOpen}
        title={confirmTitle}
        body={confirmBody}
        confirmLabel="Delete All"
        danger
        loading={actions.deleteAll.isPending}
        onConfirm={() => actions.deleteAll.mutate()}
      />
    </>
  );
}
