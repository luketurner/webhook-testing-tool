import { useMemo, useState, type ReactNode } from "react";
import {
  AppShell,
  SplitView,
  useShortcuts,
  type NavItem,
} from "@/design-system";
import { JWTInspector } from "@/components/jwt-inspector";
import { EmailList } from "@/components/lists/email-list";
import { HandlerList } from "@/components/lists/handler-list";
import { RequestList } from "@/components/lists/request-list";
import { TcpConnectionList } from "@/components/lists/tcp-connection-list";
import { DocumentationMenu } from "./documentation-menu";
import { ManualDrawer } from "./manual-drawer";
import { RequestQuickOpen } from "./request-quick-open";
import { ToolsMenu } from "./tools-menu";
import {
  useListSection,
  type ListSection,
  type NavTarget,
} from "./use-list-section";
import { UserMenu } from "./user-menu";

const LISTS: Record<ListSection, () => ReactNode> = {
  requests: () => <RequestList />,
  handlers: () => <HandlerList />,
  "tcp-connections": () => <TcpConnectionList />,
  emails: () => <EmailList />,
};

const NAV: (Omit<NavItem, "active" | "onSelect"> & { target: NavTarget })[] = [
  { label: "Requests", icon: "exchange", target: "requests" },
  { label: "Handlers", icon: "code", target: "handlers" },
  {
    label: "TCP Connections",
    shortLabel: "TCP",
    icon: "data-connection",
    target: "tcp-connections",
  },
  {
    label: "TCP Handler",
    shortLabel: "TCP handler",
    icon: "flow-end",
    target: "tcp-handler",
  },
  { label: "Emails", icon: "envelope", target: "emails" },
];

/** The authenticated dashboard: nav rail, list pane, detail pane. */
export function DashboardLayout({ children }: { children: ReactNode }) {
  const { section, active, collapsed, select } = useListSection();
  const [jwtInspectorOpen, setJwtInspectorOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);

  const shortcuts = useMemo(
    () => [
      {
        combo: "mod+k",
        label: "Jump to a request",
        group: "Navigation",
        onKeyDown: () => setQuickOpen(true),
        allowInInput: true,
      },
    ],
    [],
  );
  useShortcuts(shortcuts);

  const nav: NavItem[] = NAV.map(({ target, ...item }) => ({
    ...item,
    active: active === target,
    onSelect: () => select(target),
  }));

  return (
    <>
      <AppShell
        nav={nav}
        utilities={
          <>
            <ToolsMenu onOpenJwtInspector={() => setJwtInspectorOpen(true)} />
            <DocumentationMenu />
            <UserMenu />
          </>
        }
      >
        <SplitView collapsed={collapsed} list={LISTS[section]()}>
          {children}
        </SplitView>
      </AppShell>
      <ManualDrawer />
      <JWTInspector
        open={jwtInspectorOpen}
        onOpenChange={setJwtInspectorOpen}
      />
      <RequestQuickOpen open={quickOpen} onClose={() => setQuickOpen(false)} />
    </>
  );
}
