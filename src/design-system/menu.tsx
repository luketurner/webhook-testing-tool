import { Menu as MantineMenu, Text as MantineText } from "@mantine/core";
import { Fragment, type ReactElement } from "react";
import { useNavigate } from "react-router";
import { Check, type Icon } from "./icons";

export type MenuEntry =
  | {
      label: string;
      icon?: Icon;
      onSelect?: () => void;
      /** Navigate with react-router instead of running onSelect. */
      to?: string;
      danger?: boolean;
      disabled?: boolean;
      /** A second, smaller line under the label, e.g. why it's disabled. */
      description?: string;
      /** Shows a check mark (and aria-current) on the chosen one of a set of options. */
      checked?: boolean;
      /** Submenu. */
      items?: MenuEntry[];
    }
  | { type: "separator" }
  | { type: "label"; label: string };

interface MenuProps {
  /** A Button or IconButton. */
  trigger: ReactElement;
  items: MenuEntry[];
  position?: "bottom-end" | "bottom-start";
  width?: number;
}

/** Dropdown menu with optional labels, separators and submenus. */
export function Menu({
  trigger,
  items,
  position = "bottom-end",
  width = 240,
}: MenuProps) {
  return (
    <MantineMenu position={position} width={width}>
      <MantineMenu.Target>{trigger}</MantineMenu.Target>
      <MantineMenu.Dropdown>
        <MenuEntries items={items} />
      </MantineMenu.Dropdown>
    </MantineMenu>
  );
}

function MenuEntries({ items }: { items: MenuEntry[] }) {
  const navigate = useNavigate();
  return (
    <>
      {items.map((item, index) => {
        if ("type" in item) {
          return item.type === "separator" ? (
            <MantineMenu.Divider key={index} />
          ) : (
            <MantineMenu.Label key={index}>{item.label}</MantineMenu.Label>
          );
        }
        const IconComponent = item.icon;
        const leftSection = IconComponent ? (
          <IconComponent size={16} aria-hidden />
        ) : undefined;
        if (item.items) {
          return (
            <MantineMenu.Sub key={index} position="left-start">
              <MantineMenu.Sub.Target>
                <MantineMenu.Sub.Item leftSection={leftSection}>
                  {item.label}
                </MantineMenu.Sub.Item>
              </MantineMenu.Sub.Target>
              <MantineMenu.Sub.Dropdown>
                <MenuEntries items={item.items} />
              </MantineMenu.Sub.Dropdown>
            </MantineMenu.Sub>
          );
        }
        return (
          <Fragment key={index}>
            <MantineMenu.Item
              leftSection={leftSection}
              color={item.danger ? "red" : undefined}
              disabled={item.disabled}
              // Mantine fixes the role to menuitem, so mark the chosen option
              // with aria-current rather than menuitemradio/aria-checked.
              aria-current={item.checked || undefined}
              rightSection={
                item.checked ? <Check size={16} aria-hidden /> : undefined
              }
              onClick={() => (item.to ? navigate(item.to) : item.onSelect?.())}
            >
              {item.label}
              {item.description && (
                <MantineText size="xs" c="dimmed">
                  {item.description}
                </MantineText>
              )}
            </MantineMenu.Item>
          </Fragment>
        );
      })}
    </>
  );
}
