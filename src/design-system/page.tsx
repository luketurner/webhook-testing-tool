import type { ReactNode } from "react";

interface PageProps {
  title: ReactNode;
  /** Small non-default state tags shown after the title. */
  tags?: ReactNode;
  /** Usually a KeyValueList with layout="inline". */
  meta?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}

/** Frame for a detail page: header with title, meta and actions, then content. */
export function Page({ title, tags, meta, actions, children }: PageProps) {
  return (
    <div className="flex min-w-0 flex-col">
      <header className="border-b border-rule px-4 pt-3 pb-3">
        <div className="flex min-h-7 items-center gap-3">
          <h1 className="m-0 flex min-w-0 items-center gap-2 text-[15px] leading-snug font-semibold wrap-anywhere">
            {title}
          </h1>
          {tags && (
            <div className="flex shrink-0 items-center gap-1">{tags}</div>
          )}
          {actions && (
            <div className="ml-auto flex shrink-0 items-center gap-1">
              {actions}
            </div>
          )}
        </div>
        {meta && <div className="mt-2">{meta}</div>}
      </header>
      <div className="min-w-0 px-4 py-3">{children}</div>
    </div>
  );
}
