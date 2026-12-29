import type { ReactNode } from "react";

interface SectionProps {
  title?: ReactNode;
  actions?: ReactNode;
  /** 2 for top-level regions (separated by a rule), 3 for sub-sections. */
  level?: 2 | 3;
  children: ReactNode;
}

/** A titled region. Separated by spacing and rules, never a bordered card. */
export function Section({ title, actions, level = 3, children }: SectionProps) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <section className="wtt-section" data-level={level}>
      {(title || actions) && (
        <div className="wtt-section-head">
          {title && <Heading className="wtt-section-title">{title}</Heading>}
          {actions && (
            <div style={{ marginLeft: "auto", display: "flex", gap: 8 }}>
              {actions}
            </div>
          )}
        </div>
      )}
      {children}
    </section>
  );
}
