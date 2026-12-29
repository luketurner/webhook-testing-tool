import type { ReactNode } from "react";

/** Two columns on wide screens, one on narrow ones. */
export function Columns({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 gap-x-12 gap-y-12 xl:grid-cols-2">
      {children}
    </div>
  );
}
