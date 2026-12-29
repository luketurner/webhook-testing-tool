import type { ReactNode } from "react";
import { cx } from "./cx";

interface PublicPageProps {
  title?: ReactNode;
  description?: ReactNode;
  /** Full-width content (the shared request) instead of a narrow form. */
  wide?: boolean;
  children?: ReactNode;
}

/** Frame for pages outside the dashboard: sign in, OAuth consent, shared request. */
export function PublicPage({
  title,
  description,
  wide,
  children,
}: PublicPageProps) {
  if (wide) {
    return <div className="min-h-full bg-app">{children}</div>;
  }
  return (
    <div className="flex min-h-full items-start justify-center bg-app px-4 pt-[18vh]">
      <div
        className={cx("w-full max-w-[400px] border border-rule bg-panel p-6")}
      >
        {title && (
          <h1 className="m-0 mb-1 text-[16px] font-semibold text-fg">
            {title}
          </h1>
        )}
        {description && <p className="mb-4 text-muted">{description}</p>}
        {children}
      </div>
    </div>
  );
}
