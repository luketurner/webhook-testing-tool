import { Collapse } from "@blueprintjs/core";
import { useState, type ReactNode } from "react";
import { Icon } from "./icon";

interface DisclosureProps {
  summary: ReactNode;
  /** Right-aligned, e.g. a time. */
  meta?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
}

/** A row that expands to show details. */
export function Disclosure({
  summary,
  meta,
  children,
  defaultOpen,
}: DisclosureProps) {
  const [open, setOpen] = useState(!!defaultOpen);
  return (
    <div className="border-b border-rule last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center gap-2 px-1 py-1.5 text-left hover:bg-hover"
      >
        <Icon icon={open ? "chevron-down" : "chevron-right"} size={12} />
        <span className="flex min-w-0 flex-1 items-center gap-2">
          {summary}
        </span>
        {meta && (
          <span className="shrink-0 text-[11px] text-muted">{meta}</span>
        )}
      </button>
      <Collapse isOpen={open}>
        <div className="pt-1 pb-3 pl-6">{children}</div>
      </Collapse>
    </div>
  );
}
