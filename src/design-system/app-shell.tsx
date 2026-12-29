import type { ReactNode } from "react";
import { Button as AriaButton, Link as AriaLink } from "react-aria-components";
import { cn } from "./cn";
import type { Icon } from "./icon";
import { tokens } from "./tokens";

export interface NavItem {
  label: string;
  icon?: Icon;
  /** Navigates to this path when chosen. */
  to?: string;
  /** Called instead of navigating, e.g. to switch the list pane. */
  onSelect?: () => void;
  /** Whether this section is the current one. */
  active: boolean;
}

export interface AppShellProps {
  productName: string;
  homeTo: string;
  nav: NavItem[];
  /** Tools, Documentation and User menus, at the right of the top line. */
  utilities: ReactNode;
  children: ReactNode;
}

const navItemClass = (active: boolean) =>
  cn(
    "inline-flex h-7 cursor-default items-center px-1.5 text-sm underline-offset-[5px] decoration-1",
    tokens.focus,
    active ? "bg-mark font-semibold underline decoration-2" : "hover:underline",
  );

/** The authenticated frame: one top line, then the page. */
export function AppShell({
  productName,
  homeTo,
  nav,
  utilities,
  children,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-paper text-ink">
      <header className="sticky top-0 z-30 flex h-11 items-center gap-8 border-b border-ink bg-paper px-4">
        <AriaLink
          href={homeTo}
          className={cn("text-sm font-bold whitespace-nowrap", tokens.focus)}
        >
          {productName}
        </AriaLink>
        <nav aria-label="Sections" className="flex items-center gap-3">
          {nav.map((item) =>
            item.to !== undefined ? (
              <AriaLink
                key={item.label}
                href={item.to}
                aria-current={item.active ? "page" : undefined}
                className={navItemClass(item.active)}
              >
                {item.label}
              </AriaLink>
            ) : (
              <AriaButton
                key={item.label}
                onPress={item.onSelect}
                aria-pressed={item.active}
                className={navItemClass(item.active)}
              >
                {item.label}
              </AriaButton>
            ),
          )}
        </nav>
        <div className="ml-auto flex items-center gap-1">{utilities}</div>
      </header>
      {children}
    </div>
  );
}

/** A text button for the top line's utility menus. */
export function UtilityButton({ children }: { children: ReactNode }) {
  return (
    <AriaButton
      className={cn(
        "inline-flex h-7 cursor-default items-center px-2 text-sm hover:bg-mark pressed:bg-mark",
        tokens.focus,
      )}
    >
      {children}
    </AriaButton>
  );
}
