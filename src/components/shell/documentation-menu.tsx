import { Menu, RailButton, type MenuEntry } from "@/design-system";
import { manualSections } from "./manual-pages";
import { useManual } from "./use-manual";

export function DocumentationMenu() {
  const manual = useManual();

  const items: MenuEntry[] = [
    { label: "About", onSelect: () => manual.open("home") },
    ...manualSections.flatMap(({ label, pages }): MenuEntry[] => [
      { divider: true, title: label },
      ...pages.map(([page, title]) => ({
        label: title,
        onSelect: () => manual.open(page),
      })),
    ]),
  ];

  return (
    <Menu
      placement="right-end"
      trigger={<RailButton icon="manual" text="Docs" label="Documentation" />}
      items={items}
    />
  );
}
