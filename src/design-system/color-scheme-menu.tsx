import { IconButton } from "./icon-button";
import { Monitor, Moon, Sun } from "./icons";
import { Menu } from "./menu";
import { useColorScheme, type ColorSchemeSetting } from "./use-color-scheme";

const OPTIONS: {
  setting: ColorSchemeSetting;
  label: string;
  icon: typeof Sun;
}[] = [
  { setting: "light", label: "Light", icon: Sun },
  { setting: "dark", label: "Dark", icon: Moon },
  { setting: "auto", label: "System", icon: Monitor },
];

/** Header control that switches between light, dark and the browser's scheme. */
export function ColorSchemeMenu() {
  const { setting, setSetting } = useColorScheme();
  const current =
    OPTIONS.find((option) => option.setting === setting) ?? OPTIONS[2];
  return (
    <Menu
      width={160}
      trigger={<IconButton label="Color scheme" icon={current.icon} />}
      items={OPTIONS.map((option) => ({
        label: option.label,
        icon: option.icon,
        checked: option.setting === setting,
        onSelect: () => setSetting(option.setting),
      }))}
    />
  );
}
