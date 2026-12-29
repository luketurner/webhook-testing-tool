import type { ReactNode } from "react";

/** What to show where a list or section has nothing in it. */
export function EmptyState({
  title,
  action,
  padded,
}: {
  title: string;
  action?: ReactNode;
  /** Add page-like padding, for a region with no padding of its own. */
  padded?: boolean;
}) {
  return (
    <div
      className={
        padded
          ? "flex flex-col items-start gap-3 px-8 py-12"
          : "flex flex-col items-start gap-3"
      }
    >
      <p className="max-w-prose text-sm text-muted">{title}</p>
      {action}
    </div>
  );
}
