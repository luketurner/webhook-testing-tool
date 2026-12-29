import type { ReactNode } from "react";

/** An error that stops something from working, in red with a left rule. */
export function ErrorMessage({
  error,
  title,
}: {
  error: ReactNode | Error;
  title?: string;
}) {
  const message = error instanceof Error ? error.message : error;
  return (
    <div role="alert" className="border-l-4 border-danger py-1 pl-3 text-sm">
      {title && <p className="font-semibold text-danger">{title}</p>}
      <div className={title ? "mt-0.5" : "text-danger"}>{message}</div>
    </div>
  );
}
