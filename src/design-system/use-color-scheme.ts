import { useComputedColorScheme, useMantineColorScheme } from "@mantine/core";

/** What the user picked: a fixed scheme, or "auto" to follow the browser. */
export type ColorSchemeSetting = "light" | "dark" | "auto";

/** The user's color scheme setting, the scheme it resolves to, and a setter. */
export function useColorScheme(): {
  setting: ColorSchemeSetting;
  resolved: "light" | "dark";
  setSetting: (setting: ColorSchemeSetting) => void;
} {
  const { colorScheme, setColorScheme } = useMantineColorScheme();
  const resolved = useComputedColorScheme("light");
  return { setting: colorScheme, resolved, setSetting: setColorScheme };
}
