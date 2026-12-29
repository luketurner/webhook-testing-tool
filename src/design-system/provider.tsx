import "@mantine/core/styles.layer.css";
import "@mantine/notifications/styles.layer.css";
import "./styles.css";
import { localStorageColorSchemeManager, MantineProvider } from "@mantine/core";
import { Notifications } from "@mantine/notifications";
import type { ReactNode } from "react";
import { COLOR_SCHEME_STORAGE_KEY } from "./color-scheme-storage";
import { cssVariablesResolver, theme } from "./tokens";

const colorSchemeManager = localStorageColorSchemeManager({
  key: COLOR_SCHEME_STORAGE_KEY,
});

/**
 * Wraps the app once: theme, global styles and the toast region. The color
 * scheme follows the browser until the user picks one, which is saved in
 * localStorage.
 */
export function DesignSystemProvider({ children }: { children: ReactNode }) {
  return (
    <MantineProvider
      theme={theme}
      cssVariablesResolver={cssVariablesResolver}
      defaultColorScheme="auto"
      colorSchemeManager={colorSchemeManager}
    >
      <Notifications position="top-center" limit={4} />
      {children}
    </MantineProvider>
  );
}
