import { Tab, Tabs as BpTabs } from "@blueprintjs/core";
import { useId, type ReactNode } from "react";

export interface TabItem {
  value: string;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

interface TabsProps {
  items: TabItem[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  /** Accessible name of the tab list. */
  label?: string;
}

export function Tabs({
  items,
  defaultValue,
  value,
  onValueChange,
  label,
}: TabsProps) {
  const id = useId();
  return (
    <BpTabs
      id={id}
      defaultSelectedTabId={defaultValue ?? items[0]?.value}
      selectedTabId={value}
      onChange={(next) => onValueChange?.(String(next))}
      renderActiveTabPanelOnly
      animate={false}
      aria-label={label}
    >
      {items.map((item) => (
        <Tab
          key={item.value}
          id={item.value}
          title={item.label}
          panel={<div className="min-w-0">{item.content}</div>}
          disabled={item.disabled}
        />
      ))}
    </BpTabs>
  );
}
