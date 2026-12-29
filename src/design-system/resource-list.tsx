import { useVirtualizer } from "@tanstack/react-virtual";
import { PanelLeftClose, Search } from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";
import { Input, SearchField } from "react-aria-components";
import { cn } from "./cn";
import { IconButton } from "./icon-button";
import { Skeleton } from "./skeleton";
import { useSplitView } from "./split-view";
import { tokens } from "./tokens";

export interface ResourceListColumn {
  label: string;
  /** A CSS grid track size, e.g. "4.5rem" or "1fr". */
  width: string;
  align?: "start" | "end";
}

export type ConnectionState =
  "connected" | "connecting" | "disconnected" | "error";

export interface ResourceListProps<T> {
  title: string;
  items?: T[];
  getKey?: (item: T) => string;
  renderItem?: (item: T) => ReactNode;
  /** Replaces the virtualized rows, e.g. with a SortableList. */
  body?: ReactNode;
  search?: string;
  onSearch?: (value: string) => void;
  searchLabel?: string;
  /** Icon buttons and menus beside the title. */
  toolbar?: ReactNode;
  /** Switches and other filters under the search field. */
  filters?: ReactNode;
  /** A notice shown above the rows, e.g. a feature being turned off. */
  notice?: ReactNode;
  columns?: ResourceListColumn[];
  empty: ReactNode;
  loading?: boolean;
  /** Live-update state. Only shown when not connected. */
  connection?: ConnectionState;
  /** Called when the last rows scroll into view (infinite loading). */
  onEndReached?: () => void;
  loadingMore?: boolean;
  estimateRowHeight?: number;
}

const ColumnsContext = createContext<string | null>(null);

export function useResourceListColumns() {
  return useContext(ColumnsContext);
}

const END_THRESHOLD = 5;

function ConnectionNotice({ state }: { state?: ConnectionState }) {
  if (!state || state === "connected") return null;
  return (
    <span
      role="status"
      className={cn(
        "text-xs",
        state === "connecting" ? "text-caution" : "text-danger",
      )}
    >
      {state === "connecting" ? "Reconnecting…" : "Live updates disconnected"}
    </span>
  );
}

/** The list pane: title, search, filters, then a virtualized ruled table. */
export function ResourceList<T>({
  title,
  items = [],
  getKey = (item) => String(items.indexOf(item)),
  renderItem = () => null,
  body,
  search,
  onSearch,
  searchLabel,
  toolbar,
  filters,
  notice,
  columns,
  empty,
  loading,
  connection,
  onEndReached,
  loadingMore,
  estimateRowHeight = 44,
}: ResourceListProps<T>) {
  const split = useSplitView();
  const scrollRef = useRef<HTMLDivElement>(null);
  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estimateRowHeight,
    overscan: 8,
  });
  const virtualItems = virtualizer.getVirtualItems();
  const lastIndex = virtualItems.at(-1)?.index ?? -1;

  useEffect(() => {
    if (
      onEndReached &&
      !loadingMore &&
      items.length > 0 &&
      lastIndex >= items.length - END_THRESHOLD
    ) {
      onEndReached();
    }
  }, [lastIndex, items.length, loadingMore, onEndReached]);

  const template = columns?.map((c) => c.width).join(" ") ?? null;

  return (
    <ColumnsContext value={template}>
      <div className="flex shrink-0 flex-col gap-3 px-4 pt-4 pb-3">
        <div className="flex min-h-9 items-center gap-3">
          <h2 className="text-lg font-semibold">{title}</h2>
          <ConnectionNotice state={connection} />
          <div className="ml-auto flex items-center gap-1">
            {toolbar}
            {split && (
              <IconButton
                label="Hide list"
                icon={PanelLeftClose}
                onPress={split.close}
              />
            )}
          </div>
        </div>
        {onSearch && (
          <SearchField
            aria-label={searchLabel ?? `Search ${title.toLowerCase()}`}
            value={search}
            onChange={onSearch}
            className="relative"
          >
            <Search
              size={14}
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-2 -translate-y-1/2 text-muted"
            />
            <Input
              placeholder={searchLabel ?? `Search ${title.toLowerCase()}`}
              className={cn(
                tokens.control,
                "pl-7 [&::-webkit-search-cancel-button]:hidden",
              )}
            />
          </SearchField>
        )}
        {filters && (
          <div className="flex items-center justify-between gap-4">
            {filters}
          </div>
        )}
      </div>
      {notice && (
        <div className="shrink-0 border-t border-rule px-4 py-3 text-sm">
          {notice}
        </div>
      )}
      {columns && (
        <div
          aria-hidden
          style={{ gridTemplateColumns: template ?? undefined }}
          className="grid shrink-0 gap-3 border-y border-ink px-4 py-1 text-xs font-semibold"
        >
          {columns.map((column) => (
            <span
              key={column.label}
              className={column.align === "end" ? "text-right" : undefined}
            >
              {column.label}
            </span>
          ))}
        </div>
      )}
      <div
        ref={scrollRef}
        className={cn(
          "min-h-0 flex-1 overflow-auto",
          !columns && "border-t border-ink",
        )}
      >
        {loading ? (
          <div className="flex flex-col gap-3 p-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} height={20} />
            ))}
          </div>
        ) : body !== undefined ? (
          body
        ) : items.length === 0 ? (
          <div className="px-4 py-8">{empty}</div>
        ) : (
          <div
            role="list"
            aria-label={title}
            style={{
              height: virtualizer.getTotalSize(),
              position: "relative",
            }}
          >
            {virtualItems.map((row) => {
              const item = items[row.index];
              return (
                <div
                  key={getKey(item)}
                  role="listitem"
                  data-index={row.index}
                  ref={virtualizer.measureElement}
                  className="absolute top-0 left-0 w-full"
                  style={{ transform: `translateY(${row.start}px)` }}
                >
                  {renderItem(item)}
                </div>
              );
            })}
          </div>
        )}
        {loadingMore && (
          <p className="p-4 text-center text-xs text-muted">Loading more…</p>
        )}
      </div>
    </ColumnsContext>
  );
}
