import { useHotkeys } from "@blueprintjs/core";
import { useMemo } from "react";

export interface Shortcut {
  /** Key combination, e.g. "j", "/", "mod+k". */
  combo: string;
  /** Shown in the "?" shortcuts dialog. */
  label: string;
  /** Heading in the shortcuts dialog. */
  group?: string;
  onKeyDown: (event: KeyboardEvent) => void;
  disabled?: boolean;
  allowInInput?: boolean;
}

/**
 * Registers global keyboard shortcuts while the component is mounted. They are
 * listed in the dialog that "?" opens. Pass a memoized array.
 */
export function useShortcuts(shortcuts: Shortcut[]) {
  const configs = useMemo(
    () =>
      shortcuts.map((shortcut) => ({
        ...shortcut,
        global: true,
        preventDefault: true,
      })),
    [shortcuts],
  );
  useHotkeys(configs);
}
