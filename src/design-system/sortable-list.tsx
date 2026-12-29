import { GripVertical } from "lucide-react";
import type { ReactNode } from "react";
import {
  Button as AriaButton,
  DropIndicator,
  GridList,
  GridListItem,
  useDragAndDrop,
  type Key,
} from "react-aria-components";
import { useLocation } from "react-router";
import { cn } from "./cn";
import { tokens } from "./tokens";

export interface SortableListProps<T> {
  label: string;
  items: T[];
  getKey: (item: T) => string;
  getTextValue: (item: T) => string;
  /** Each row links here. */
  getTo: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  /** Called with the items in their new order after a drop. */
  onReorder: (items: T[]) => void;
}

function moveKeys<T>(
  items: T[],
  getKey: (item: T) => string,
  moved: Set<Key>,
  target: Key,
  position: "before" | "after" | "on",
): T[] {
  const kept = items.filter((item) => !moved.has(getKey(item)));
  const moving = items.filter((item) => moved.has(getKey(item)));
  let index = kept.findIndex((item) => getKey(item) === target);
  if (index === -1) return items;
  if (position === "after") index += 1;
  return [...kept.slice(0, index), ...moving, ...kept.slice(index)];
}

/**
 * A list whose rows are links and can be reordered by dragging the grip, or
 * with the keyboard (focus the grip, press Enter, arrow to the spot, Enter).
 */
export function SortableList<T>({
  label,
  items,
  getKey,
  getTextValue,
  getTo,
  renderItem,
  onReorder,
}: SortableListProps<T>) {
  const { pathname } = useLocation();
  const { dragAndDropHooks } = useDragAndDrop({
    getItems: (keys) => [...keys].map((key) => ({ "text/plain": String(key) })),
    onReorder: (event) => {
      onReorder(
        moveKeys(
          items,
          getKey,
          event.keys,
          event.target.key,
          event.target.dropPosition,
        ),
      );
    },
    renderDropIndicator: (target) => (
      <DropIndicator
        target={target}
        className="h-0.5 outline-none drop-target:bg-ink"
      />
    ),
  });

  return (
    <GridList
      aria-label={label}
      items={items.map((item) => ({ id: getKey(item), item }))}
      dragAndDropHooks={dragAndDropHooks}
      className="outline-none"
    >
      {({ id, item }) => {
        const to = getTo(item);
        const active = pathname === to;
        return (
          <GridListItem
            id={id}
            href={to}
            textValue={getTextValue(item)}
            className={cn(
              "flex cursor-default items-center gap-1 border-b border-rule py-2 pr-4 pl-1 text-sm hover:bg-wash",
              tokens.focus,
              "focus-visible:relative focus-visible:z-10",
              "dragging:opacity-40 drop-target:bg-wash",
              active && "bg-mark hover:bg-mark",
            )}
          >
            <AriaButton
              slot="drag"
              aria-label={`Reorder ${getTextValue(item)}`}
              className={cn(
                "flex h-8 w-6 shrink-0 cursor-grab items-center justify-center text-muted hover:text-ink",
                tokens.focus,
              )}
            >
              <GripVertical size={14} aria-hidden />
            </AriaButton>
            <div className="min-w-0 flex-1">{renderItem(item)}</div>
          </GridListItem>
        );
      }}
    </GridList>
  );
}
