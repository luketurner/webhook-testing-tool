import type { ReactNode } from "react";
import { cn } from "./cn";

export interface SectionProps {
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  /** "major" sections get a black rule and 20px title; "minor" a 14px title. */
  level?: "major" | "minor";
}

/** A titled region, separated by a rule rather than a box. */
export function Section({
  title,
  actions,
  children,
  level = "major",
}: SectionProps) {
  const major = level === "major";
  return (
    <section className={cn("min-w-0", major && "border-t border-ink pt-3")}>
      <div
        className={cn(
          "flex min-h-7 items-center justify-between gap-4",
          major ? "mb-5" : "mb-2",
        )}
      >
        {major ? (
          <h2 className="text-lg font-semibold">{title}</h2>
        ) : (
          <h3 className="text-sm font-semibold">{title}</h3>
        )}
        {actions && <div className="flex items-center gap-1">{actions}</div>}
      </div>
      <div className={cn("flex flex-col", major ? "gap-8" : "gap-3")}>
        {children}
      </div>
    </section>
  );
}
