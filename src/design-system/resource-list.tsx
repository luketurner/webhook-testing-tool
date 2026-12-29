import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { ListPane, type ListPaneProps } from "./list-pane";
import { Skeleton } from "./skeleton";
import { layout } from "./tokens";
import { useShortcuts } from "./use-shortcuts";

export interface ListColumn {
  key: string;
  label: string;
  /** CSS grid track, e.g. "64px" or "minmax(0,1fr)". */
  width: string;
  align?: "left" | "right";
}

interface ResourceListProps<T> extends Omit<
  ListPaneProps,
  "children" | "scroll"
> {
  items: T[];
  getKey: (item: T) => string;
  /** Route of an item, for keyboard navigation and the active row. */
  getTo: (item: T) => string;
  /** Renders a ResourceListItem. */
  renderItem: (item: T) => ReactNode;
  /** Column headers for single-line rows that pass `cells`. */
  columns?: ListColumn[];
  rowHeight?: number;
  empty: ReactNode;
  loading?: boolean;
  /** Called when the last rows scroll into view. */
  onEndReached?: () => void;
  loadingMore?: boolean;
}

const END_THRESHOLD = 5;

/** A virtualized, keyboard-navigable list of resources (j / k). */
export function ResourceList<T>({
  items,
  getKey,
  getTo,
  renderItem,
  columns,
  rowHeight = layout.rowHeight,
  empty,
  loading,
  onEndReached,
  loadingMore,
  ...pane
}: ResourceListProps<T>) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => rowHeight,
    overscan: 10,
  });
  const virtualItems = virtualizer.getVirtualItems();
  const lastIndex = virtualItems.at(-1)?.index ?? -1;

  useEffect(() => {
    if (onEndReached && lastIndex >= items.length - END_THRESHOLD) {
      onEndReached();
    }
  }, [lastIndex, items.length, onEndReached]);

  const activeIndex = items.findIndex((item) => getTo(item) === pathname);

  // The shortcuts read the latest list through a ref, so they are registered
  // once. Re-registering on every render loops through the hotkeys provider.
  const latest = useRef({ items, activeIndex, getTo, navigate, virtualizer });
  latest.current = { items, activeIndex, getTo, navigate, virtualizer };

  const title = pane.title.toLowerCase();
  const shortcuts = useMemo(() => {
    const move = (delta: number) => {
      const { items, activeIndex, getTo, navigate, virtualizer } =
        latest.current;
      if (items.length === 0) return;
      const next =
        activeIndex === -1
          ? 0
          : Math.min(items.length - 1, Math.max(0, activeIndex + delta));
      virtualizer.scrollToIndex(next);
      navigate(getTo(items[next]));
    };
    return [
      {
        combo: "j",
        label: `Next in ${title}`,
        group: "Lists",
        onKeyDown: () => move(1),
      },
      {
        combo: "k",
        label: `Previous in ${title}`,
        group: "Lists",
        onKeyDown: () => move(-1),
      },
    ];
  }, [title]);
  useShortcuts(shortcuts);

  const gridTemplate = columns?.map((c) => c.width).join(" ");

  return (
    <ListPane {...pane}>
      {columns && items.length > 0 && (
        <div
          className="grid shrink-0 items-center gap-2 border-b border-rule px-3 text-[11px] text-muted"
          style={{ gridTemplateColumns: gridTemplate, height: 24 }}
          aria-hidden="true"
        >
          {columns.map((column) => (
            <span
              key={column.key}
              className={column.align === "right" ? "text-right" : undefined}
            >
              {column.label}
            </span>
          ))}
        </div>
      )}
      <div
        ref={scrollRef}
        className="min-h-0 flex-1 overflow-auto"
        style={
          gridTemplate
            ? ({ "--wtt-list-columns": gridTemplate } as React.CSSProperties)
            : undefined
        }
      >
        {loading ? (
          <div className="p-3">
            <Skeleton lines={8} height={rowHeight - 8} />
          </div>
        ) : items.length === 0 ? (
          empty
        ) : (
          <ul
            className="relative m-0 list-none p-0"
            style={{ height: virtualizer.getTotalSize() }}
          >
            {virtualItems.map((row) => (
              <li
                key={getKey(items[row.index])}
                className="absolute top-0 left-0 w-full"
                style={{
                  height: row.size,
                  transform: `translateY(${row.start}px)`,
                }}
              >
                {renderItem(items[row.index])}
              </li>
            ))}
          </ul>
        )}
        {loadingMore && (
          <div className="p-3 text-center text-[11px] text-muted">
            Loading more…
          </div>
        )}
      </div>
    </ListPane>
  );
}
