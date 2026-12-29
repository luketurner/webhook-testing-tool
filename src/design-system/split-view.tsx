import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { layout } from "./tokens";

interface SplitViewProps {
  list: ReactNode;
  children: ReactNode;
  listWidth?: number;
  /** Hide the list pane. */
  collapsed?: boolean;
}

const STORAGE_KEY = "wtt.listWidth";

function clamp(width: number) {
  return Math.min(layout.listMaxWidth, Math.max(layout.listMinWidth, width));
}

/** List pane + detail pane with a draggable divider. */
export function SplitView({
  list,
  children,
  listWidth = layout.listWidth,
  collapsed,
}: SplitViewProps) {
  const [width, setWidth] = useState(() => {
    const stored = Number(localStorage.getItem(STORAGE_KEY));
    return stored ? clamp(stored) : listWidth;
  });
  const dragStart = useRef<{ x: number; width: number } | null>(null);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, String(width));
  }, [width]);

  const onPointerMove = useCallback((event: PointerEvent) => {
    if (!dragStart.current) return;
    setWidth(
      clamp(dragStart.current.width + event.clientX - dragStart.current.x),
    );
  }, []);

  const onPointerUp = useCallback(() => {
    dragStart.current = null;
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
  }, [onPointerMove]);

  const onPointerDown = (event: React.PointerEvent) => {
    dragStart.current = { x: event.clientX, width };
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowLeft") setWidth((w) => clamp(w - 20));
    if (event.key === "ArrowRight") setWidth((w) => clamp(w + 20));
  };

  return (
    <div className="flex h-full min-h-0 min-w-0 flex-1">
      {!collapsed && (
        <>
          <aside
            className="flex min-h-0 shrink-0 flex-col bg-panel"
            style={{ width }}
          >
            {list}
          </aside>
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize list"
            aria-valuenow={width}
            aria-valuemin={layout.listMinWidth}
            aria-valuemax={layout.listMaxWidth}
            tabIndex={0}
            onPointerDown={onPointerDown}
            onKeyDown={onKeyDown}
            className="w-1 shrink-0 cursor-col-resize border-l border-rule hover:bg-accent-strong focus-visible:bg-accent-strong focus-visible:outline-none"
          />
        </>
      )}
      <main className="min-h-0 min-w-0 flex-1 overflow-auto">{children}</main>
    </div>
  );
}
