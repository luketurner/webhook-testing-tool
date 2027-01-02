import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { EmptyState, PageSkeleton } from "@/design-system";
import { getErrorMessage } from "@/util/error-message";
import { firstEntityRoute, type ListedEntity } from "./first-entity-route";

interface SectionIndexPageProps {
  /** e.g. "/handlers"; items open at `${basePath}/${id}`. */
  basePath: string;
  items: readonly ListedEntity[] | undefined;
  loading: boolean;
  /** The list query's error, if it failed. */
  error: unknown;
  showArchived?: boolean;
  emptyTitle: string;
  /** The create button shown with the empty state, if the dashboard can create one. */
  emptyAction?: ReactNode;
}

/**
 * The detail pane at a section's own URL (e.g. `#/handlers`): opens the item
 * at the top of the section's list, or says the list is empty. The redirect
 * replaces the history entry, so Back skips the bare section URL.
 */
export function SectionIndexPage({
  basePath,
  items,
  loading,
  error,
  showArchived,
  emptyTitle,
  emptyAction,
}: SectionIndexPageProps) {
  // A failed refetch keeps the items already loaded, so only report the error
  // when there is nothing to open.
  if (!items && error) {
    return (
      <EmptyState title={`Couldn't load the list: ${getErrorMessage(error)}`} />
    );
  }
  if (loading || !items) return <PageSkeleton />;
  const route = firstEntityRoute(basePath, items, { showArchived });
  if (route) return <Navigate to={route} replace />;
  return <EmptyState title={emptyTitle} action={emptyAction} />;
}
