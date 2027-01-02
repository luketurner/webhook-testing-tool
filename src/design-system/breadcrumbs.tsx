import { Fragment } from "react";
import { Link } from "react-router";
import { ChevronRight } from "./icons";

export interface BreadcrumbItem {
  label: string;
  /** Omitted for the current (last) item. */
  to?: string;
}

/** A trail of links to the levels above the current one. */
export function Breadcrumbs({
  items,
  label = "Breadcrumb",
}: {
  items: BreadcrumbItem[];
  label?: string;
}) {
  return (
    <nav aria-label={label} className="wtt-breadcrumbs">
      {items.map((item, index) => (
        <Fragment key={index}>
          {index > 0 && (
            <ChevronRight size={12} aria-hidden className="wtt-muted" />
          )}
          {item.to ? (
            <Link to={item.to} className="wtt-breadcrumb-link">
              {item.label}
            </Link>
          ) : (
            <span aria-current="page" className="wtt-breadcrumb-current">
              {item.label}
            </span>
          )}
        </Fragment>
      ))}
    </nav>
  );
}
