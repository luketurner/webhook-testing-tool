import { useCallback, useEffect, useState, type ReactNode } from "react";
import { DndProvider, useDrag, useDrop } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { cx } from "./cx";
import { Icon } from "./icon";

const ITEM_TYPE = "sortable-item";

interface DragItem {
  index: number;
}

function SortableRow({
  index,
  move,
  onDrop,
  children,
}: {
  index: number;
  move: (from: number, to: number) => void;
  onDrop: () => void;
  children: ReactNode;
}) {
  const [{ isDragging }, drag, preview] = useDrag({
    type: ITEM_TYPE,
    item: { index },
    collect: (monitor) => ({ isDragging: monitor.isDragging() }),
    end: onDrop,
  });
  const [{ isOver }, drop] = useDrop({
    accept: ITEM_TYPE,
    hover: (dragged: DragItem) => {
      if (dragged.index !== index) {
        move(dragged.index, index);
        dragged.index = index;
      }
    },
    collect: (monitor) => ({ isOver: monitor.isOver() }),
  });

  return (
    <li
      ref={(node) => {
        drop(node);
        preview(node);
      }}
      className={cx(
        "flex items-stretch border-b border-rule/60",
        isDragging && "opacity-40",
        isOver && "bg-hover",
      )}
    >
      <span
        ref={(node) => {
          drag(node);
        }}
        aria-label="Drag to reorder"
        title="Drag to reorder"
        className="flex cursor-grab items-center pl-2 text-faint hover:text-fg active:cursor-grabbing"
      >
        <Icon icon="drag-handle-vertical" size={14} />
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </li>
  );
}

interface SortableListProps<T> {
  items: T[];
  getKey: (item: T) => string;
  /** Called with the new order when a drag ends and the order changed. */
  onReorder: (items: T[]) => void;
  renderItem: (item: T) => ReactNode;
}

/** A drag-to-reorder list. */
export function SortableList<T>({
  items,
  getKey,
  onReorder,
  renderItem,
}: SortableListProps<T>) {
  const [local, setLocal] = useState(items);

  useEffect(() => setLocal(items), [items]);

  const move = useCallback((from: number, to: number) => {
    setLocal((current) => {
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }, []);

  const handleDrop = useCallback(() => {
    setLocal((current) => {
      const changed = current.some(
        (item, index) => getKey(item) !== getKey(items[index]),
      );
      if (changed) onReorder(current);
      return current;
    });
  }, [items, getKey, onReorder]);

  return (
    <DndProvider backend={HTML5Backend}>
      <ul className="m-0 list-none p-0">
        {local.map((item, index) => (
          <SortableRow
            key={getKey(item)}
            index={index}
            move={move}
            onDrop={handleDrop}
          >
            {renderItem(item)}
          </SortableRow>
        ))}
      </ul>
    </DndProvider>
  );
}
