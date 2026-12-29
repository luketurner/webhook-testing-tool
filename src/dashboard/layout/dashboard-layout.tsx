import type { ReactNode } from "react";
import { AppShell, ColorSchemeMenu, SplitView } from "@/design-system";
import { DocumentationMenu } from "./documentation-menu";
import { ManualDrawer } from "./manual-drawer";
import { SectionList } from "./section-list";
import { SECTIONS } from "./sections";
import { ToolsMenu } from "./tools-menu";
import { useActiveSection } from "./use-active-section";
import { UserMenu } from "./user-menu";

/** The authenticated frame: header tabs, list pane, detail pane, manual. */
export function DashboardLayout({ children }: { children: ReactNode }) {
  const { active, select, listCollapsed } = useActiveSection();
  return (
    <AppShell
      nav={SECTIONS.map((section) => ({
        label: section.label,
        active: section.id === active,
        onSelect: () => select(section.id),
      }))}
      utilities={
        <>
          <ToolsMenu />
          <DocumentationMenu />
          <UserMenu />
          <ColorSchemeMenu />
        </>
      }
    >
      <SplitView
        list={<SectionList section={active} />}
        collapsed={listCollapsed}
      >
        {children}
      </SplitView>
      <ManualDrawer />
    </AppShell>
  );
}
