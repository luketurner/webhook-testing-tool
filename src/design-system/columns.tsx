import type { ReactNode } from "react";

/** One column on narrow screens, two on wide ones. */
export function Columns({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-x-8 gap-y-4 xl:grid-cols-2">
      {children}
    </div>
  );
}
