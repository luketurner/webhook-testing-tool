import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { cn } from "./cn";
import { useResourceListColumns } from "./resource-list";
import { tokens } from "./tokens";

export interface ResourceListItemProps {
  to: string;
  /** Main line (used when there are no columns). */
  primary?: ReactNode;
  secondary?: ReactNode;
  meta?: ReactNode;
  trailing?: ReactNode;
  /** One node per ResourceList column. */
  cells?: ReactNode[];
  /** Dim the row, e.g. for archived items. */
  dimmed?: boolean;
  title?: string;
}

/** One row of a ResourceList; a link that is highlighted when current. */
export function ResourceListItem({
  to,
  primary,
  secondary,
  meta,
  trailing,
  cells,
  dimmed,
  title,
}: ResourceListItemProps) {
  const template = useResourceListColumns();
  return (
    <NavLink
      to={to}
      title={title}
      className={({ isActive }) =>
        cn(
          "block border-b border-rule px-4 py-2 text-sm hover:bg-wash",
          tokens.focus,
          "focus-visible:relative focus-visible:z-10",
          isActive && "bg-mark hover:bg-mark",
          dimmed && !isActive && "text-muted",
        )
      }
    >
      {cells && template ? (
        <div
          className="grid items-baseline gap-3"
          style={{ gridTemplateColumns: template }}
        >
          {cells.map((cell, i) => (
            <div key={i} className="min-w-0">
              {cell}
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-baseline gap-3">
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{primary}</div>
            {secondary && (
              <div className="truncate text-xs text-muted">{secondary}</div>
            )}
          </div>
          {meta && <div className="shrink-0 text-xs text-muted">{meta}</div>}
          {trailing}
        </div>
      )}
    </NavLink>
  );
}
