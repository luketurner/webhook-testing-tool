import type { ReactNode } from "react";
import { cn } from "./cn";

export interface KeyValueItem {
  label: string;
  value: ReactNode;
  mono?: boolean;
}

/** Facts about a thing, as a two-column definition list. */
export function KeyValueList({
  items,
  columns = 1,
}: {
  items: KeyValueItem[];
  /** Lay the pairs out in up to three columns on wide screens. */
  columns?: 1 | 2 | 3;
}) {
  return (
    <dl
      className={cn(
        "grid gap-x-10",
        columns === 2 && "lg:grid-cols-2",
        columns === 3 && "lg:grid-cols-3",
      )}
    >
      {items.map((item) => (
        <div
          key={item.label}
          className="grid grid-cols-[minmax(7rem,max-content)_1fr] gap-x-4 border-b border-rule py-1.5"
        >
          <dt className="text-sm text-muted">{item.label}</dt>
          <dd
            className={cn(
              "min-w-0 text-sm whitespace-pre-line wrap-anywhere",
              item.mono && "font-mono text-[13px]",
            )}
          >
            {item.value ?? <span className="text-muted">—</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
