import type { ReactNode } from "react";
import { cx } from "./cx";

export interface KeyValueItem {
  label: ReactNode;
  value: ReactNode;
  mono?: boolean;
  "data-testid"?: string;
}

interface KeyValueListProps {
  items: KeyValueItem[];
  /** "stacked": label column + value column. "inline": pairs in a wrapping row. */
  layout?: "stacked" | "inline";
}

export function KeyValueList({ items, layout = "stacked" }: KeyValueListProps) {
  if (layout === "inline") {
    return (
      <dl className="m-0 flex flex-wrap gap-x-6 gap-y-1">
        {items.map((item, index) => (
          <div key={index} className="flex min-w-0 items-baseline gap-2">
            <dt className="text-muted">{item.label}</dt>
            <dd
              className={cx(
                "m-0 min-w-0",
                item.mono && "font-mono text-[12px]",
              )}
              data-testid={item["data-testid"]}
            >
              {item.value}
            </dd>
          </div>
        ))}
      </dl>
    );
  }
  return (
    <dl className="m-0 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-6 gap-y-1">
      {items.map((item, index) => (
        <div key={index} className="contents">
          <dt className="text-muted">{item.label}</dt>
          <dd
            className={cx(
              "m-0 min-w-0 wrap-anywhere",
              item.mono && "font-mono text-[12px]",
            )}
            data-testid={item["data-testid"]}
          >
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
