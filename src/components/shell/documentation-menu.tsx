import { Menu, UtilityButton, type MenuEntry } from "@/design-system";
import { manualSections } from "./manual-sections";
import { useOpenManual } from "./use-open-manual";

export function DocumentationMenu() {
  const openManual = useOpenManual();
  const items: MenuEntry[] = [
    { label: "About", onSelect: () => openManual("home") },
    ...manualSections.flatMap(({ label, pages }): MenuEntry[] => [
      { type: "separator" },
      {
        type: "section",
        label,
        items: pages.map(([page, title]) => ({
          label: title,
          onSelect: () => openManual(page),
        })),
      },
    ]),
  ];
  return (
    <Menu
      trigger={<UtilityButton>Documentation</UtilityButton>}
      items={items}
    />
  );
}
