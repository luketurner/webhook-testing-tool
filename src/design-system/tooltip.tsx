import type { ReactElement, ReactNode } from "react";
import { Tooltip as AriaTooltip, TooltipTrigger } from "react-aria-components";

/** Short text shown on hover and keyboard focus of its single child. */
export function Tooltip({
  content,
  children,
}: {
  content: ReactNode;
  children: ReactElement;
}) {
  return (
    <TooltipTrigger delay={500} closeDelay={0}>
      {children}
      <AriaTooltip
        offset={6}
        className="border border-ink bg-ink px-2 py-1 text-xs text-paper"
      >
        {content}
      </AriaTooltip>
    </TooltipTrigger>
  );
}
