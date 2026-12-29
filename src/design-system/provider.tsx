import "./setup";
import { HotkeysProvider } from "@blueprintjs/core";
import type { ReactNode } from "react";

/** Wraps the app: theme, keyboard shortcuts and the "?" shortcuts dialog. */
export function DesignSystemProvider({ children }: { children: ReactNode }) {
  return <HotkeysProvider>{children}</HotkeysProvider>;
}
