// Design tokens for the "Console" style. Colors are Blueprint's dark palette;
// the same values are exposed to CSS as Tailwind theme variables in theme.css.
export const colors = {
  app: "#1C2127",
  panel: "#252A31",
  hover: "#2F343C",
  rule: "#383E47",
  fg: "#F6F7F9",
  muted: "#ABB3BF",
  faint: "#738091",
  accent: "#4C90F0",
  accentStrong: "#2D72D2",
  warning: "#FBB360",
  danger: "#FA999C",
} as const;

export const layout = {
  /** Width of the navigation rail. */
  railWidth: 76,
  /** Default and allowed widths of the list pane. */
  listWidth: 460,
  listMinWidth: 300,
  listMaxWidth: 720,
  /** Height of a single-line list row. */
  rowHeight: 28,
  /** Height of a two-line list row. */
  twoLineRowHeight: 46,
} as const;

export const dialogWidths = {
  small: 440,
  medium: 680,
  large: 960,
  full: "calc(100vw - 80px)",
} as const;

export type DialogSize = keyof typeof dialogWidths;
