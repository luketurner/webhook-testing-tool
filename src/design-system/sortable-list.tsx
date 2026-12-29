import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { DndProvider, useDrag, useDrop } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { GripVertical } from "./icons";

const ITEM_TYPE = "sortable-row";

interface SortableListProps<T> {
  items: T[];
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  /** Called once when a drag ends, with the items in their new order. */
  onReorder: (items: T[]) => void;
}

/** Drag-to-reorder list. Rows keep their own rendering via `renderItem`. */
export function SortableList<T>({
  items,
  getKey,
  renderItem,
  onReorder,
}: SortableListProps<T>) {
  const [local, setLocal] = useState(items);
  const latest = useRef(local);
  latest.current = local;

  useEffect(() => setLocal(items), [items]);

  const move = useCallback((from: number, to: number) => {
    setLocal((previous) => {
      const next = [...previous];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  }, []);

  return (
    <DndProvider backend={HTML5Backend}>
      {local.map((item, index) => (
        <SortableRow
          key={getKey(item)}
          id={getKey(item)}
          index={index}
          move={move}
          onDrop={() => onReorder(latest.current)}
        >
          {renderItem(item)}
        </SortableRow>
      ))}
    </DndProvider>
  );
}

function SortableRow({
  id,
  index,
  move,
  onDrop,
  children,
}: {
  id: string;
  index: number;
  move: (from: number, to: number) => void;
  onDrop: () => void;
  children: ReactNode;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLSpanElement>(null);
  const [{ isDragging }, drag, preview] = useDrag({
    type: ITEM_TYPE,
    item: { id, index },
    collect: (monitor) => ({ isDragging: monitor.isDragging() }),
    end: onDrop,
  });
  const [, drop] = useDrop({
    accept: ITEM_TYPE,
    hover: (dragged: { id: string; index: number }) => {
      if (dragged.index !== index) {
        move(dragged.index, index);
        dragged.index = index;
      }
    },
  });
  drag(handleRef);
  preview(drop(rowRef));

  return (
    <div
      ref={rowRef}
      className="wtt-sortable-row"
      data-dragging={isDragging || undefined}
    >
      <span ref={handleRef} className="wtt-drag-handle" title="Drag to reorder">
        <GripVertical size={14} aria-hidden />
      </span>
      {children}
    </div>
  );
}
