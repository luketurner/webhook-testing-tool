import {
  Menu as BpMenu,
  MenuDivider,
  MenuItem,
  PopoverNext,
} from "@blueprintjs/core";
import type { ReactNode } from "react";
import { useHref, useLinkClickHandler, type To } from "react-router";
import type { IconName } from "./icon";

export interface MenuItemSpec {
  label: ReactNode;
  icon?: IconName;
  onSelect?: () => void;
  /** Client-side route. */
  to?: To;
  danger?: boolean;
  disabled?: boolean;
  /** Submenu. */
  items?: MenuEntry[];
}

export interface MenuDividerSpec {
  divider: true;
  /** Heading for the group that follows. */
  title?: string;
}

export type MenuEntry = MenuItemSpec | MenuDividerSpec;

function isDivider(entry: MenuEntry): entry is MenuDividerSpec {
  return "divider" in entry;
}

function RouteMenuItem({ item, to }: { item: MenuItemSpec; to: To }) {
  const href = useHref(to);
  const handleClick = useLinkClickHandler(to);
  return (
    <MenuItem
      text={item.label}
      icon={item.icon}
      href={href}
      onClick={handleClick}
      disabled={item.disabled}
    />
  );
}

function renderEntries(entries: MenuEntry[]): ReactNode {
  return entries.map((entry, index) => {
    if (isDivider(entry)) {
      return <MenuDivider key={`divider-${index}`} title={entry.title} />;
    }
    if (entry.to !== undefined) {
      return <RouteMenuItem key={index} item={entry} to={entry.to} />;
    }
    return (
      <MenuItem
        key={index}
        text={entry.label}
        icon={entry.icon}
        intent={entry.danger ? "danger" : undefined}
        disabled={entry.disabled}
        onClick={entry.onSelect}
      >
        {entry.items ? renderEntries(entry.items) : undefined}
      </MenuItem>
    );
  });
}

interface MenuProps {
  /** The element that opens the menu, usually an IconButton. */
  trigger: ReactNode;
  items: MenuEntry[];
  placement?: "bottom-end" | "bottom-start" | "right-start" | "right-end";
}

export function Menu({ trigger, items, placement = "bottom-end" }: MenuProps) {
  return (
    <PopoverNext
      content={<BpMenu small>{renderEntries(items)}</BpMenu>}
      placement={placement}
      animation="minimal"
      arrow={false}
    >
      {trigger}
    </PopoverNext>
  );
}
