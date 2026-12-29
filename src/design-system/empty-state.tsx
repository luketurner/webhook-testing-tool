import type { ReactNode } from "react";

interface EmptyStateProps {
  title: ReactNode;
  action?: ReactNode;
}

export function EmptyState({ title, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-4 py-8 text-center text-muted">
      <p>{title}</p>
      {action}
    </div>
  );
}
