import type { ReactNode } from "react";

interface SectionProps {
  title?: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

/** A titled region. Separated by spacing and a rule under the title, not a box. */
export function Section({
  title,
  description,
  actions,
  children,
}: SectionProps) {
  return (
    <section className="mb-5 min-w-0 last:mb-0">
      {(title || actions) && (
        <div className="mb-2 flex min-h-6 items-center gap-2 border-b border-rule pb-1">
          {title && (
            <h2 className="m-0 text-[13px] font-semibold text-fg">{title}</h2>
          )}
          {actions && (
            <div className="ml-auto flex items-center gap-1">{actions}</div>
          )}
        </div>
      )}
      {description && <p className="mb-2 text-muted">{description}</p>}
      {children}
    </section>
  );
}
