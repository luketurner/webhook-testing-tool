import type { ReactNode } from "react";

export interface PageProps {
  title: ReactNode;
  /** Small text after the title, e.g. a status code. */
  status?: ReactNode;
  /** Usually a KeyValueList. */
  meta?: ReactNode;
  actions?: ReactNode;
  /** Content above the title, e.g. a back link. */
  before?: ReactNode;
  children?: ReactNode;
  /** Constrain the page to a readable form width. */
  narrow?: boolean;
}

/** The frame of a detail page: a large title, its facts, then sections. */
export function Page({
  title,
  status,
  meta,
  actions,
  before,
  children,
  narrow,
}: PageProps) {
  return (
    <article
      className={
        narrow
          ? "w-full max-w-3xl px-10 pt-8 pb-16"
          : "w-full min-w-0 px-10 pt-8 pb-16"
      }
    >
      {before && <div className="mb-4">{before}</div>}
      <header className="flex items-start gap-6">
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-medium tracking-tight wrap-anywhere">
            {title}
          </h1>
          {status && <div className="mt-2 text-lg">{status}</div>}
        </div>
        {actions && (
          <div className="flex shrink-0 items-center gap-2 pt-1">{actions}</div>
        )}
      </header>
      {meta && <div className="mt-6">{meta}</div>}
      <div className="mt-10 flex flex-col gap-12">{children}</div>
    </article>
  );
}
