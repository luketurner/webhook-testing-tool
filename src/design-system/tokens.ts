import {
  createTheme,
  type CSSVariablesResolver,
  type MantineColorsTuple,
} from "@mantine/core";

/**
 * Workbench design tokens. This file and `styles.css` are the only places
 * colors, spacing, radius and type are defined.
 */

// Deep teal, centred on #0F766E (index 7 is the primary shade).
const accent: MantineColorsTuple = [
  "#f0fdfa",
  "#ccfbf1",
  "#99f6e4",
  "#5eead4",
  "#2dd4bf",
  "#14b8a6",
  "#0d9488",
  "#0f766e",
  "#115e59",
  "#134e4a",
];

export const SANS_STACK =
  'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const MONO_STACK =
  'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';

/** Pixel sizes used by layout components. */
export const layout = {
  headerHeight: 48,
  listWidth: 320,
  listMinWidth: 240,
  listMaxWidth: 560,
  listRowHeight: 56,
  contentMaxWidth: 1400,
  formMaxWidth: 760,
};

export const theme = createTheme({
  colors: { accent },
  primaryColor: "accent",
  // Lighter teal on dark surfaces keeps buttons and links readable.
  primaryShade: { light: 7, dark: 5 },
  white: "#ffffff",
  black: "#1f2328",
  fontFamily: SANS_STACK,
  fontFamilyMonospace: MONO_STACK,
  fontSizes: {
    xs: "12px",
    sm: "14px",
    md: "14px",
    lg: "16px",
    xl: "20px",
  },
  lineHeights: {
    xs: "1.4",
    sm: "1.5",
    md: "1.5",
    lg: "1.5",
    xl: "1.4",
  },
  headings: {
    fontFamily: SANS_STACK,
    fontWeight: "600",
    sizes: {
      h1: { fontSize: "20px", lineHeight: "1.4" },
      h2: { fontSize: "16px", lineHeight: "1.4" },
      h3: { fontSize: "14px", lineHeight: "1.4" },
      h4: { fontSize: "14px", lineHeight: "1.4" },
    },
  },
  radius: {
    xs: "4px",
    sm: "6px",
    md: "6px",
    lg: "6px",
    xl: "6px",
  },
  defaultRadius: "sm",
  spacing: {
    xs: "4px",
    sm: "8px",
    md: "16px",
    lg: "24px",
    xl: "32px",
  },
  shadows: {
    xs: "none",
    sm: "none",
    md: "0 4px 16px rgba(15, 23, 42, 0.12)",
    lg: "0 8px 32px rgba(15, 23, 42, 0.16)",
    xl: "0 12px 48px rgba(15, 23, 42, 0.2)",
  },
  focusRing: "auto",
  cursorType: "pointer",
  components: {
    Button: { defaultProps: { size: "sm" } },
    ActionIcon: {
      defaultProps: { size: "md", variant: "subtle", color: "gray" },
    },
    TextInput: { defaultProps: { size: "sm" } },
    PasswordInput: { defaultProps: { size: "sm" } },
    Textarea: { defaultProps: { size: "sm" } },
    Select: { defaultProps: { size: "sm" } },
    Switch: { defaultProps: { size: "sm" } },
    Menu: {
      defaultProps: {
        shadow: "md",
        position: "bottom-end",
        withinPortal: true,
      },
    },
    Popover: { defaultProps: { shadow: "md" } },
    Modal: { defaultProps: { centered: true, radius: "sm" } },
    Tooltip: { defaultProps: { openDelay: 300, withArrow: false } },
  },
});

/**
 * `primaryShade` also lightens every other color's filled variant in the dark
 * scheme. White text on red-5 is too faint, so filled red stays darker.
 */
export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {},
  light: {},
  dark: {
    "--mantine-color-red-filled": "var(--mantine-color-red-8)",
    "--mantine-color-red-filled-hover": "var(--mantine-color-red-9)",
  },
});
