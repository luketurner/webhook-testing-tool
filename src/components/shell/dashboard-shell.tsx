import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import { AppShell, SplitView, type NavItem } from "@/design-system";
import { EmailList } from "@/components/lists/email-list";
import { HandlerList } from "@/components/lists/handler-list";
import { RequestList } from "@/components/lists/request-list";
import { TcpConnectionList } from "@/components/lists/tcp-connection-list";
import { DocumentationMenu } from "./documentation-menu";
import { ManualDrawer } from "./manual-drawer";
import { ToolsMenu } from "./tools-menu";
import { UserMenu } from "./user-menu";

type ListSection = "Requests" | "Handlers" | "TCP Connections" | "Emails";

/** The list that belongs to a URL, so the pane follows navigation. */
function sectionForPath(path: string): ListSection | "TCP Handler" {
  if (path.startsWith("/handlers")) return "Handlers";
  if (path.startsWith("/tcp-connections")) return "TCP Connections";
  if (path === "/tcp-handler") return "TCP Handler";
  if (path.startsWith("/emails")) return "Emails";
  return "Requests";
}

const lists: Record<ListSection, () => ReactNode> = {
  Requests: () => <RequestList />,
  Handlers: () => <HandlerList />,
  "TCP Connections": () => <TcpConnectionList />,
  Emails: () => <EmailList />,
};

export function DashboardShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [section, setSection] = useState<ListSection>("Requests");
  const [listOpen, setListOpen] = useState(true);
  const routeSection = sectionForPath(pathname);

  // Follow the URL: opening a handler shows the handler list, and so on. The
  // TCP handler page has no list, so the last list stays.
  useEffect(() => {
    if (routeSection !== "TCP Handler") setSection(routeSection);
  }, [routeSection]);

  // Choosing the section that is already shown hides or shows the list.
  const selectList = (next: ListSection) => {
    if (next === section) setListOpen((open) => !open);
    else {
      setSection(next);
      setListOpen(true);
    }
  };

  const listItem = (label: ListSection): NavItem => ({
    label,
    active: routeSection !== "TCP Handler" && section === label,
    onSelect: () => selectList(label),
  });

  const nav: NavItem[] = [
    listItem("Requests"),
    listItem("Handlers"),
    listItem("TCP Connections"),
    {
      label: "TCP Handler",
      to: "/tcp-handler",
      active: routeSection === "TCP Handler",
    },
    listItem("Emails"),
  ];

  return (
    <AppShell
      productName="Webhook Testing Tool"
      homeTo="/"
      nav={nav}
      utilities={
        <>
          <ToolsMenu />
          <DocumentationMenu />
          <UserMenu />
        </>
      }
    >
      <SplitView
        list={lists[section]()}
        listOpen={listOpen}
        onListOpenChange={setListOpen}
      >
        {children}
      </SplitView>
      <ManualDrawer />
    </AppShell>
  );
}
