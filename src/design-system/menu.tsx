import { ChevronRight } from "lucide-react";
import { Fragment, type ReactElement } from "react";
import {
  Header,
  Menu as AriaMenu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Popover,
  Separator,
  SubmenuTrigger,
} from "react-aria-components";
import { cn } from "./cn";
import type { Icon } from "./icon";
import { tokens } from "./tokens";

export interface MenuActionItem {
  type?: "item";
  label: string;
  icon?: Icon;
  onSelect?: () => void;
  /** Navigate to a react-router path instead of calling onSelect. */
  to?: string;
  danger?: boolean;
  disabled?: boolean;
  /** Opens a submenu. */
  items?: MenuEntry[];
}

export interface MenuSeparator {
  type: "separator";
}

export interface MenuGroup {
  type: "section";
  label: string;
  items: MenuActionItem[];
}

export type MenuEntry = MenuActionItem | MenuSeparator | MenuGroup;

const popoverClass = cn(
  tokens.surface,
  "min-w-56 overflow-auto py-1 entering:animate-none",
);

function renderEntries(entries: MenuEntry[], prefix: string) {
  return entries.map((entry, index) => {
    const key = `${prefix}${index}`;
    if (entry.type === "separator") {
      return <Separator key={key} className="my-1 border-t border-rule" />;
    }
    if (entry.type === "section") {
      return (
        <MenuSection key={key} id={key}>
          <Header className="px-3 pt-2 pb-1 text-xs font-semibold text-muted">
            {entry.label}
          </Header>
          {renderEntries(entry.items, `${key}-`)}
        </MenuSection>
      );
    }
    return <Item key={key} id={key} item={entry} />;
  });
}

function Item({ id, item }: { id: string; item: MenuActionItem }) {
  const IconComponent = item.icon;
  const content = (
    <MenuItem
      id={id}
      textValue={item.label}
      href={item.to}
      isDisabled={item.disabled}
      onAction={item.onSelect}
      className={cn(tokens.option, item.danger && "text-danger")}
    >
      {IconComponent ? (
        <IconComponent size={14} aria-hidden />
      ) : (
        <span className="w-3.5" aria-hidden />
      )}
      <span className="flex-1">{item.label}</span>
      {item.items && <ChevronRight size={14} aria-hidden />}
    </MenuItem>
  );

  if (!item.items) return content;

  return (
    <SubmenuTrigger>
      {content}
      <Popover className={popoverClass} offset={-4}>
        <AriaMenu className="outline-none">
          {renderEntries(item.items, `${id}-`)}
        </AriaMenu>
      </Popover>
    </SubmenuTrigger>
  );
}

export interface MenuProps {
  /** A Button or IconButton that opens the menu. */
  trigger: ReactElement;
  items: MenuEntry[];
  placement?: "bottom start" | "bottom end" | "right top" | "top end";
  label?: string;
}

export function Menu({
  trigger,
  items,
  placement = "bottom end",
  label,
}: MenuProps) {
  return (
    <MenuTrigger>
      {trigger}
      <Popover placement={placement} offset={4} className={popoverClass}>
        <AriaMenu aria-label={label} className="outline-none">
          <Fragment>{renderEntries(items, "m")}</Fragment>
        </AriaMenu>
      </Popover>
    </MenuTrigger>
  );
}
