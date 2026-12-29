import { Group, TextInput } from "@mantine/core";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useRef, type ReactNode } from "react";
import { Search } from "./icons";
import { Notice } from "./notice";
import { ListSkeleton } from "./skeleton";
import { EmptyState } from "./empty-state";
import { layout } from "./tokens";

export type ConnectionState =
  "connected" | "connecting" | "disconnected" | "error";

interface ResourceListProps<T> {
  title: string;
  items?: T[];
  getKey?: (item: T) => string;
  renderItem?: (item: T) => ReactNode;
  /** Custom rows (e.g. a SortableList) instead of items/renderItem. */
  rows?: ReactNode;
  /** Controlled search text; omit both to hide the search box. */
  search?: string;
  onSearch?: (value: string) => void;
  searchPlaceholder?: string;
  /** Buttons beside the title. */
  toolbar?: ReactNode;
  /** Controls under the search box, e.g. a "Show archived" switch. */
  filters?: ReactNode;
  /** Shown above the rows, e.g. a configuration notice. */
  notice?: ReactNode;
  empty?: string;
  loading?: boolean;
  /** Live-update state; a notice appears only when not connected. */
  connection?: ConnectionState;
  /** Virtualize rows (for long lists). */
  virtual?: boolean;
  /** Called when the user scrolls near the end (virtual lists only). */
  onEndReached?: () => void;
  footer?: ReactNode;
}

const END_THRESHOLD = 5;

/** The list pane used by Requests, Handlers, TCP Connections and Emails. */
export function ResourceList<T>({
  title,
  items = [],
  getKey = String,
  renderItem = () => null,
  rows,
  search,
  onSearch,
  searchPlaceholder,
  toolbar,
  filters,
  notice,
  empty,
  loading,
  connection,
  virtual,
  onEndReached,
  footer,
}: ResourceListProps<T>) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: virtual ? items.length : 0,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => layout.listRowHeight,
    overscan: 8,
  });
  const virtualItems = virtualizer.getVirtualItems();
  const lastIndex = virtualItems.at(-1)?.index ?? -1;

  useEffect(() => {
    if (virtual && onEndReached && lastIndex >= items.length - END_THRESHOLD) {
      onEndReached();
    }
  }, [virtual, onEndReached, lastIndex, items.length]);

  let body: ReactNode;
  if (loading) {
    body = <ListSkeleton rows={5} />;
  } else if (rows !== undefined) {
    body = rows;
  } else if (items.length === 0) {
    body = <EmptyState title={empty} />;
  } else if (virtual) {
    body = (
      <div
        style={{
          height: virtualizer.getTotalSize(),
          position: "relative",
          width: "100%",
        }}
      >
        {virtualItems.map((row) => (
          <div
            key={getKey(items[row.index])}
            data-index={row.index}
            ref={virtualizer.measureElement}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              transform: `translateY(${row.start}px)`,
            }}
          >
            {renderItem(items[row.index])}
          </div>
        ))}
      </div>
    );
  } else {
    body = items.map((item) => (
      <div key={getKey(item)}>{renderItem(item)}</div>
    ));
  }

  return (
    <>
      <div className="wtt-list-header">
        <Group justify="space-between" wrap="nowrap" mih={28}>
          <h2 className="wtt-section-title" style={{ fontSize: 16 }}>
            {title}
          </h2>
          {toolbar && (
            <Group gap={2} wrap="nowrap">
              {toolbar}
            </Group>
          )}
        </Group>
        {onSearch && (
          <TextInput
            aria-label={searchPlaceholder ?? `Search ${title.toLowerCase()}`}
            placeholder={searchPlaceholder ?? `Search ${title.toLowerCase()}`}
            leftSection={<Search size={16} />}
            value={search ?? ""}
            onChange={(event) => onSearch(event.currentTarget.value)}
          />
        )}
        {filters}
      </div>
      {connection && connection !== "connected" && (
        <Notice tone={connection === "connecting" ? "info" : "warning"}>
          {connection === "connecting"
            ? "Connecting for live updates…"
            : "Live updates disconnected. New items appear after a refresh."}
        </Notice>
      )}
      {notice}
      <div ref={scrollRef} className="wtt-list-scroll">
        {body}
        {footer}
      </div>
    </>
  );
}
