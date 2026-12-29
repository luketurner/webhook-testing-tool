import type { ReactNode } from "react";
import { Link as AriaLink } from "react-aria-components";
import { tokens } from "./tokens";
import { cn } from "./cn";

/** An inline underlined link to a react-router path. */
export function TextLink({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <AriaLink
      href={to}
      className={cn(
        "cursor-pointer underline underline-offset-2 hover:bg-mark",
        tokens.focus,
      )}
    >
      {children}
    </AriaLink>
  );
}
