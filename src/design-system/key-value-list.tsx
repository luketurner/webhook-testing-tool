import { Fragment, type ReactNode } from "react";

export interface KeyValueItem {
  label: ReactNode;
  value: ReactNode;
  mono?: boolean;
}

interface KeyValueListProps {
  items: (KeyValueItem | false | null | undefined)[];
  /** Two label/value pairs per row on wide screens. */
  columns?: 1 | 2;
}

/** Label/value metadata, rendered as a `<dl>`. */
export function KeyValueList({ items, columns = 1 }: KeyValueListProps) {
  return (
    <dl className="wtt-kv" data-columns={columns}>
      {items.filter(Boolean).map((item, index) => {
        const { label, value, mono } = item as KeyValueItem;
        return (
          <Fragment key={index}>
            <dt>{label}</dt>
            <dd className={mono ? "wtt-mono" : undefined}>
              {value ?? <span className="wtt-muted">none</span>}
            </dd>
          </Fragment>
        );
      })}
    </dl>
  );
}
