import type { ReactNode } from "react";
import { Link } from "react-router";

export interface LinkListItem {
  key: string;
  to: string;
  primary: ReactNode;
  trailing?: ReactNode;
}

/** A compact one-line list of links (e.g. recent requests). */
export function LinkList({ items }: { items: LinkListItem[] }) {
  return (
    <ul className="wtt-link-list">
      {items.map((item) => (
        <li key={item.key}>
          <Link to={item.to} className="wtt-link-list-row">
            <span className="wtt-truncate" style={{ flex: 1 }}>
              {item.primary}
            </span>
            {item.trailing && (
              <span className="wtt-muted" style={{ flex: "none" }}>
                {item.trailing}
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
