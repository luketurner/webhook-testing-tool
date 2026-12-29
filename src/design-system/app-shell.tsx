import type { ReactNode } from "react";
import { Link } from "react-router";
import { Icon, type IconName } from "./icon";
import { RailButton } from "./rail-button";
import { layout } from "./tokens";

export interface NavItem {
  label: string;
  /** Shown under the icon when the label is too long for the rail. */
  shortLabel?: string;
  icon: IconName;
  active: boolean;
  onSelect: () => void;
}

interface AppShellProps {
  nav: NavItem[];
  /** Menus pinned to the bottom of the rail (Tools, Documentation, User). */
  utilities?: ReactNode;
  children: ReactNode;
}

/** The authenticated frame: navigation rail plus content. */
export function AppShell({ nav, utilities, children }: AppShellProps) {
  return (
    <div className="flex h-full min-h-0">
      <nav
        aria-label="Sections"
        className="flex shrink-0 flex-col border-r border-rule bg-panel"
        style={{ width: layout.railWidth }}
      >
        <Link
          to="/"
          className="flex h-11 items-center justify-center border-b border-rule text-fg hover:bg-hover"
          aria-label="Webhook Testing Tool home"
        >
          <Icon icon="exchange" size={18} />
        </Link>
        <div className="flex flex-col py-1">
          {nav.map((item) => (
            <RailButton
              key={item.label}
              icon={item.icon}
              text={item.shortLabel ?? item.label}
              label={item.label}
              active={item.active}
              onClick={item.onSelect}
            />
          ))}
        </div>
        <div className="mt-auto flex flex-col border-t border-rule py-1">
          {utilities}
        </div>
      </nav>
      <div className="flex min-w-0 flex-1">{children}</div>
    </div>
  );
}
