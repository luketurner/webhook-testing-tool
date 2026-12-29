import type { ReactNode } from "react";
import {
  Tab,
  TabList,
  TabPanel,
  Tabs as AriaTabs,
  type Key,
} from "react-aria-components";
import { cn } from "./cn";
import { tokens } from "./tokens";

export interface TabItem {
  value: string;
  label: ReactNode;
  content: ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  label: string;
  defaultValue?: string;
  value?: string;
  onChange?: (value: string) => void;
  /** Controls placed at the right end of the tab row. */
  actions?: ReactNode;
}

/** Underlined text tabs; the selected tab is highlighted. */
export function Tabs({
  items,
  label,
  defaultValue,
  value,
  onChange,
  actions,
}: TabsProps) {
  return (
    <AriaTabs
      defaultSelectedKey={defaultValue ?? items[0]?.value}
      selectedKey={value}
      onSelectionChange={(key: Key) => onChange?.(String(key))}
      className="flex min-w-0 flex-col"
    >
      <div className="flex flex-wrap items-end gap-x-4 gap-y-2 border-b border-ink">
        <TabList aria-label={label} className="flex gap-1">
          {items.map((item) => (
            <Tab
              key={item.value}
              id={item.value}
              className={cn(
                "-mb-px cursor-default border-b-2 border-transparent px-2 py-1 text-sm whitespace-nowrap hover:border-neutral-400",
                tokens.focus,
                "selected:border-ink selected:bg-mark selected:font-semibold",
              )}
            >
              {item.label}
            </Tab>
          ))}
        </TabList>
        {actions && (
          <div className="ml-auto flex items-center gap-2 pb-1">{actions}</div>
        )}
      </div>
      {items.map((item) => (
        <TabPanel
          key={item.value}
          id={item.value}
          className={cn("min-w-0 pt-4", tokens.focus)}
        >
          {item.content}
        </TabPanel>
      ))}
    </AriaTabs>
  );
}
