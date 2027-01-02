import type { ReactNode } from "react";
import { Navigate } from "react-router";
import { EmptyState, PageSkeleton } from "@/design-system";
import { firstEntityRoute, type ListedEntity } from "./first-entity-route";

interface SectionIndexPageProps {
  /** e.g. "/handlers"; items open at `${basePath}/${id}`. */
  basePath: string;
  items: readonly ListedEntity[] | undefined;
  loading: boolean;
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
  showArchived,
  emptyTitle,
  emptyAction,
}: SectionIndexPageProps) {
  if (loading || !items) return <PageSkeleton />;
  const route = firstEntityRoute(basePath, items, { showArchived });
  if (route) return <Navigate to={route} replace />;
  return <EmptyState title={emptyTitle} action={emptyAction} />;
}
