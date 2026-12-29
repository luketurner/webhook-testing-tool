import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";

export type ListSection =
  "requests" | "handlers" | "tcp-connections" | "emails";
export type NavTarget = ListSection | "tcp-handler";

function sectionForPath(path: string): ListSection | null {
  if (path.startsWith("/handlers")) return "handlers";
  if (path.startsWith("/tcp-connections") || path === "/tcp-handler")
    return "tcp-connections";
  if (path.startsWith("/emails")) return "emails";
  if (path.startsWith("/requests") || path === "/") return "requests";
  return null;
}

/**
 * Which list the list pane shows. Follows the URL, and the nav switches it
 * without navigating. Selecting the current section again hides the pane.
 */
export function useListSection() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [section, setSection] = useState<ListSection>(
    () => sectionForPath(pathname) ?? "requests",
  );
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const next = sectionForPath(pathname);
    if (next) setSection(next);
  }, [pathname]);

  const active: NavTarget =
    pathname === "/tcp-handler" ? "tcp-handler" : section;

  const select = (target: NavTarget) => {
    if (target === "tcp-handler") {
      navigate("/tcp-handler");
      return;
    }
    if (target === active) {
      setCollapsed(!collapsed);
    } else {
      setSection(target);
      setCollapsed(false);
    }
  };

  return { section, active, collapsed, select };
}
