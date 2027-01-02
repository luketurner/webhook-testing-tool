/** The fields of a list item that decide whether it can be opened. */
export interface ListedEntity {
  id: string;
  archived_timestamp?: unknown;
}

/**
 * The route of the item at the top of a section's list, or null when there
 * is nothing to open. Archived items are skipped unless the list shows them.
 */
export function firstEntityRoute(
  basePath: string,
  items: readonly ListedEntity[],
  { showArchived = false }: { showArchived?: boolean } = {},
): string | null {
  const first = items.find((item) => showArchived || !item.archived_timestamp);
  return first ? `${basePath}/${first.id}` : null;
}
