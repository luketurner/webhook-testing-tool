import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { sectionForPath, type SectionId } from "./sections";

/**
 * Which section's tab is active and which list the pane shows. Follows the
 * URL; pages that belong to no section (e.g. User management) keep the last
 * section.
 */
export function useActiveSection(): SectionId {
  const location = useLocation();
  const [active, setActive] = useState<SectionId>(
    () => sectionForPath(location.pathname) ?? "requests",
  );

  useEffect(() => {
    const fromPath = sectionForPath(location.pathname);
    if (fromPath) setActive(fromPath);
  }, [location.pathname]);

  return active;
}
