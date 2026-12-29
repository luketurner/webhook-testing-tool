import { AppShell as MantineAppShell } from "@mantine/core";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { layout } from "./tokens";

export interface NavItem {
  label: string;
  /** Navigates when set; otherwise `onSelect` runs. */
  to?: string;
  onSelect?: () => void;
  active: boolean;
}

interface AppShellProps {
  nav: NavItem[];
  /** Tools, Documentation, User and color scheme menus, right-aligned in the header. */
  utilities?: ReactNode;
  children: ReactNode;
}

/** Authenticated frame: a 48px header with section tabs, then the content. */
export function AppShell({ nav, utilities, children }: AppShellProps) {
  return (
    <MantineAppShell header={{ height: layout.headerHeight }} withBorder>
      <MantineAppShell.Header>
        <div className="wtt-header">
          <Link to="/" className="wtt-brand">
            Webhook Testing Tool
          </Link>
          <nav className="wtt-nav" aria-label="Sections">
            {nav.map((item) =>
              item.to ? (
                <Link
                  key={item.label}
                  to={item.to}
                  className="wtt-nav-item"
                  data-active={item.active || undefined}
                  aria-current={item.active ? "page" : undefined}
                >
                  {item.label}
                </Link>
              ) : (
                <button
                  key={item.label}
                  type="button"
                  className="wtt-nav-item"
                  data-active={item.active || undefined}
                  aria-pressed={item.active}
                  onClick={item.onSelect}
                >
                  {item.label}
                </button>
              ),
            )}
          </nav>
          <div style={{ marginLeft: "auto", display: "flex", gap: 4 }}>
            {utilities}
          </div>
        </div>
      </MantineAppShell.Header>
      <MantineAppShell.Main>{children}</MantineAppShell.Main>
    </MantineAppShell>
  );
}
