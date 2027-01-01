import type { ReactNode } from "react";
import { Link, NavLink } from "react-router";
import type { Icon } from "./icons";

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
  /** Overrides the router's match, for rows that differ only in the query. */
  active?: boolean;
  /** An icon before `primary`. */
  icon?: Icon;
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
  active,
  icon: IconComponent,
}: ResourceListItemProps) {
  const content = (
    <>
      <span className="wtt-list-line">
        <span className="wtt-truncate" style={{ flex: 1 }}>
          {IconComponent ? (
            <span className="wtt-list-label">
              <IconComponent size={14} aria-hidden />
              <span className="wtt-truncate">{primary}</span>
            </span>
          ) : (
            primary
          )}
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
    </>
  );
  // A plain Link when the caller decides: NavLink would also mark every row
  // whose path matches, whatever the query.
  if (active !== undefined) {
    return (
      <Link
        to={to}
        className={active ? "wtt-list-row active" : "wtt-list-row"}
        aria-current={active ? "page" : undefined}
        data-dimmed={dimmed || undefined}
        title={title}
      >
        {content}
      </Link>
    );
  }
  return (
    <NavLink
      to={to}
      className="wtt-list-row"
      data-dimmed={dimmed || undefined}
      title={title}
    >
      {content}
    </NavLink>
  );
}
