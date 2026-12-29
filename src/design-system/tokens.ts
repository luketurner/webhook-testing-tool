/**
 * Shared class recipes for the Ledger style. Raw values (colors, type scale)
 * live in styles.css; this file names the combinations components reuse.
 */
export const tokens = {
  focus: "outline-none focus-visible:focus-ring",
  /** Text field and select trigger box */
  control:
    "h-9 w-full border border-neutral-400 bg-paper px-2 text-sm text-ink placeholder:text-muted outline-none focus-visible:focus-ring focus:focus-ring invalid:border-danger disabled:bg-wash disabled:text-muted",
  /** Floating surfaces: menus, popovers, select lists, tooltips */
  surface: "border border-ink bg-paper text-ink outline-none",
  /** A menu or list option */
  option:
    "flex cursor-default items-center gap-2 px-3 py-1.5 text-sm outline-none focus:bg-mark hover:bg-mark selected:font-semibold disabled:text-muted disabled:hover:bg-transparent",
  label: "text-sm font-semibold text-ink",
  description: "text-xs text-muted",
  mono: "font-mono text-xs",
  /** Rule used between sections */
  sectionRule: "border-t border-ink",
} as const;
