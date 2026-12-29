import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import {
  Button as AriaButton,
  Disclosure as AriaDisclosure,
  DisclosurePanel,
  Heading,
} from "react-aria-components";
import { cn } from "./cn";
import { tokens } from "./tokens";

/** A row that expands to show more, e.g. a handler execution or advanced fields. */
export function Disclosure({
  summary,
  children,
  defaultExpanded,
}: {
  summary: ReactNode;
  children: ReactNode;
  defaultExpanded?: boolean;
}) {
  return (
    <AriaDisclosure
      defaultExpanded={defaultExpanded}
      className="group border-b border-rule"
    >
      <Heading className="m-0">
        <AriaButton
          slot="trigger"
          className={cn(
            "flex w-full cursor-default items-center gap-2 py-2 text-left text-sm hover:bg-wash",
            tokens.focus,
          )}
        >
          <ChevronRight
            size={14}
            aria-hidden
            className="shrink-0 transition-transform group-data-[expanded]:rotate-90"
          />
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {summary}
          </div>
        </AriaButton>
      </Heading>
      <DisclosurePanel>
        <div className="flex flex-col gap-6 pt-2 pb-6 pl-6">{children}</div>
      </DisclosurePanel>
    </AriaDisclosure>
  );
}
