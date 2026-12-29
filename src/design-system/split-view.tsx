import { useLocalStorage } from "@mantine/hooks";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { layout } from "./tokens";

interface SplitViewProps {
  list: ReactNode;
  children: ReactNode;
  listWidth?: number;
  /** Hides the list pane. */
  collapsed?: boolean;
}

const clamp = (value: number) =>
  Math.min(layout.listMaxWidth, Math.max(layout.listMinWidth, value));

/** List pane and detail pane, with a draggable (and keyboard) resize handle. */
export function SplitView({
  list,
  children,
  listWidth = layout.listWidth,
  collapsed = false,
}: SplitViewProps) {
  const [width, setWidth] = useLocalStorage({
    key: "wtt-list-width",
    defaultValue: listWidth,
  });
  const [dragging, setDragging] = useState(false);
  const start = useRef({ x: 0, width });

  const onPointerDown = useCallback(
    (event: React.PointerEvent<HTMLButtonElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      start.current = { x: event.clientX, width };
      setDragging(true);
    },
    [width],
  );
  const onPointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (!dragging) return;
    setWidth(clamp(start.current.width + event.clientX - start.current.x));
  };
  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowLeft") setWidth(clamp(width - 16));
    if (event.key === "ArrowRight") setWidth(clamp(width + 16));
  };

  return (
    <div className="wtt-split">
      {!collapsed && (
        <>
          <aside className="wtt-split-list" style={{ width }}>
            {list}
          </aside>
          <button
            type="button"
            className="wtt-split-handle"
            aria-label="Resize list"
            data-active={dragging || undefined}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={() => setDragging(false)}
            onKeyDown={onKeyDown}
          />
        </>
      )}
      <main className="wtt-split-detail">{children}</main>
    </div>
  );
}
