import { PanelLeftOpen } from "lucide-react";
import { createContext, useContext, type ReactNode } from "react";
import { IconButton } from "./icon-button";

interface SplitViewContextValue {
  close: () => void;
}

const SplitViewContext = createContext<SplitViewContextValue | null>(null);

/** Lets a list pane offer a "Hide list" control. */
export function useSplitView() {
  return useContext(SplitViewContext);
}

export interface SplitViewProps {
  list: ReactNode;
  children: ReactNode;
  listWidth?: number;
  listOpen: boolean;
  onListOpenChange: (open: boolean) => void;
}

/**
 * The list pane (sticky, scrolls on its own) beside the detail, which scrolls
 * with the document. The list can be hidden to give the detail full width.
 */
export function SplitView({
  list,
  children,
  listWidth = 480,
  listOpen,
  onListOpenChange,
}: SplitViewProps) {
  return (
    <SplitViewContext value={{ close: () => onListOpenChange(false) }}>
      <div className="flex min-h-[calc(100vh-2.75rem)] items-start">
        {listOpen ? (
          <aside
            style={{ width: listWidth }}
            className="sticky top-11 flex h-[calc(100vh-2.75rem)] shrink-0 flex-col border-r border-ink"
          >
            {list}
          </aside>
        ) : (
          <div className="sticky top-11 flex h-[calc(100vh-2.75rem)] w-11 shrink-0 justify-center border-r border-ink pt-2">
            <IconButton
              label="Show list"
              icon={PanelLeftOpen}
              onPress={() => onListOpenChange(true)}
            />
          </div>
        )}
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </SplitViewContext>
  );
}
