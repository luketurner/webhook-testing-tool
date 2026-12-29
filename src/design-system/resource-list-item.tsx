import type { ReactNode } from "react";
import { NavLink } from "react-router";

interface ResourceListItemProps {
  to: string;
  /** First line, left. */
  primary: ReactNode;
  /** First line, right (usually a Timestamp). */
  meta?: ReactNode;
  /** Second line, left. */
  secondary?: ReactNode;
  /** Second line, right. */
  trailing?: ReactNode;
  /** Shows the row in muted text (e.g. archived). */
  dimmed?: boolean;
  title?: string;
}

/** A two-line list row, rendered as a react-router NavLink. */
export function ResourceListItem({
  to,
  primary,
  meta,
  secondary,
  trailing,
  dimmed,
  title,
}: ResourceListItemProps) {
  return (
    <NavLink
      to={to}
      className="wtt-list-row"
      data-dimmed={dimmed || undefined}
      title={title}
    >
      <span className="wtt-list-line">
        <span className="wtt-truncate" style={{ flex: 1 }}>
          {primary}
        </span>
        {meta && (
          <span className="wtt-muted" style={{ flex: "none", fontSize: 12 }}>
            {meta}
          </span>
        )}
      </span>
      {(secondary || trailing) && (
        <span className="wtt-list-line" style={{ fontSize: 12 }}>
          <span className="wtt-truncate wtt-muted" style={{ flex: 1 }}>
            {secondary}
          </span>
          {trailing && <span style={{ flex: "none" }}>{trailing}</span>}
        </span>
      )}
    </NavLink>
  );
}
