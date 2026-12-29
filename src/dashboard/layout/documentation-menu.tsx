import { Button, ChevronDown, Menu, type MenuEntry } from "@/design-system";
import { MANUAL_SECTIONS } from "./manual-pages";
import { useOpenManual } from "./use-open-manual";

export function DocumentationMenu() {
  const openManual = useOpenManual();
  const items: MenuEntry[] = [
    { label: "About", onSelect: () => openManual("home") },
    ...MANUAL_SECTIONS.flatMap(({ label, pages }): MenuEntry[] => [
      { type: "separator" },
      { type: "label", label },
      ...pages.map(([page, title]) => ({
        label: title,
        onSelect: () => openManual(page),
      })),
    ]),
  ];
  return (
    <Menu
      trigger={
        <Button variant="subtle" trailingIcon={ChevronDown}>
          Documentation
        </Button>
      }
      items={items}
    />
  );
}
