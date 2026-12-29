import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { cx } from "./cx";

interface ResourceListItemProps {
  to: string;
  /** Single-line row: one node per ResourceList column. */
  cells?: ReactNode[];
  /** Two-line row: first line. */
  primary?: ReactNode;
  secondary?: ReactNode;
  /** Right side of the first line, e.g. a time. */
  meta?: ReactNode;
  /** Dim the row, e.g. archived items. */
  muted?: boolean;
  title?: string;
}

const ROW =
  "block h-full border-b border-rule/60 px-3 text-fg no-underline hover:bg-hover hover:text-fg hover:no-underline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent aria-[current=page]:bg-accent-strong/30";

export function ResourceListItem({
  to,
  cells,
  primary,
  secondary,
  meta,
  muted,
  title,
}: ResourceListItemProps) {
  if (cells) {
    return (
      <NavLink
        to={to}
        title={title}
        className={cx(
          ROW,
          "grid items-center gap-2 text-[12px]",
          muted && "opacity-55",
        )}
        style={{ gridTemplateColumns: "var(--wtt-list-columns)" }}
      >
        {cells.map((cell, index) => (
          <span key={index} className="min-w-0 truncate">
            {cell}
          </span>
        ))}
      </NavLink>
    );
  }
  return (
    <NavLink
      to={to}
      title={title}
      className={cx(
        ROW,
        "flex min-h-11 flex-col justify-center gap-0.5 py-1.5",
        muted && "opacity-55",
      )}
    >
      <span className="flex min-w-0 items-center gap-2">
        <span className="min-w-0 flex-1 truncate">{primary}</span>
        {meta && (
          <span className="shrink-0 text-[11px] text-muted">{meta}</span>
        )}
      </span>
      {secondary && (
        <span className="truncate text-[12px] text-muted">{secondary}</span>
      )}
    </NavLink>
  );
}
