import type { ReactNode } from "react";

/** The product line above a page shown without signing in. */
export function PublicFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <div className="border-b border-ink px-6 py-3 text-sm font-bold">
        Webhook Testing Tool
      </div>
      {children}
    </div>
  );
}

/** A narrow page outside the dashboard: sign-in, OAuth consent. */
export function PublicPage({
  title,
  description,
  children,
  "data-testid": testId,
}: {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  "data-testid"?: string;
}) {
  return (
    <PublicFrame>
      <main
        className="mx-auto w-full max-w-md px-6 pt-24 pb-16"
        data-testid={testId}
      >
        <h1 className="text-3xl font-medium tracking-tight">{title}</h1>
        {description && (
          <div className="mt-3 text-sm text-muted">{description}</div>
        )}
        {children && (
          <div className="mt-8 border-t border-ink pt-6">{children}</div>
        )}
      </main>
    </PublicFrame>
  );
}
