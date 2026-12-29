import { useMemo, useRef, type ReactNode } from "react";
import { cx } from "./cx";
import { Icon } from "./icon";
import { StateTag } from "./state-tag";
import { TextField } from "./text-field";
import { useShortcuts } from "./use-shortcuts";

export type ConnectionState = "connected" | "connecting" | "disconnected";

export interface ListPaneProps {
  title: string;
  /** Actions in the header: list menu, "new" button. */
  toolbar?: ReactNode;
  search?: string;
  onSearch?: (value: string) => void;
  searchPlaceholder?: string;
  /** Controls under the search box, e.g. "Show archived". */
  filters?: ReactNode;
  /** A message above the list, e.g. a feature that is turned off. */
  notice?: ReactNode;
  /** Live-update state. Only shown when not connected. */
  connection?: ConnectionState;
  /** Make the body scroll. ResourceList scrolls on its own. */
  scroll?: boolean;
  children: ReactNode;
}

/** The list column: header with title, actions, search and filters, then the list. */
export function ListPane({
  title,
  toolbar,
  search,
  onSearch,
  searchPlaceholder,
  filters,
  notice,
  connection,
  scroll,
  children,
}: ListPaneProps) {
  const searchRef = useRef<HTMLInputElement>(null);
  const shortcuts = useMemo(
    () =>
      onSearch
        ? [
            {
              combo: "/",
              label: `Search ${title.toLowerCase()}`,
              group: "Lists",
              onKeyDown: () => searchRef.current?.focus(),
            },
          ]
        : [],
    [onSearch, title],
  );
  useShortcuts(shortcuts);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-col gap-2 border-b border-rule px-3 py-2">
        <div className="flex h-7 items-center gap-2">
          <h2 className="m-0 text-[13px] font-semibold">{title}</h2>
          {connection && connection !== "connected" && (
            <StateTag state={connection} />
          )}
          <div className="ml-auto flex items-center gap-1">{toolbar}</div>
        </div>
        {onSearch && (
          <TextField
            ref={searchRef}
            type="search"
            icon="search"
            placeholder={searchPlaceholder ?? `Search ${title.toLowerCase()}`}
            aria-label={searchPlaceholder ?? `Search ${title.toLowerCase()}`}
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") e.currentTarget.blur();
            }}
            rightElement={
              <kbd className="mr-2 mt-1.5 inline-block px-1 font-mono text-[11px] text-faint">
                /
              </kbd>
            }
          />
        )}
        {filters && <div className="flex items-center gap-4">{filters}</div>}
      </div>
      {notice && (
        <div className="flex gap-2 border-b border-rule px-3 py-2 text-muted">
          <Icon icon="info-sign" className="mt-0.5" />
          <div className="min-w-0">{notice}</div>
        </div>
      )}
      <div
        className={cx(
          "flex min-h-0 flex-1 flex-col",
          scroll && "overflow-auto",
        )}
      >
        {children}
      </div>
    </div>
  );
}
