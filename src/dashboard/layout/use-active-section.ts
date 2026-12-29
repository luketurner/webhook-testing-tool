import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { SECTIONS, sectionForPath, type SectionId } from "./sections";

/**
 * Which section's tab is active and which list the pane shows. Follows the
 * URL, but a tab without its own route (e.g. Handlers) switches the list
 * pane without navigating, as the icon rail did before. Choosing the active
 * tab again hides or shows the list.
 */
export function useActiveSection() {
  const location = useLocation();
  const navigate = useNavigate();
  const [active, setActive] = useState<SectionId>(
    () => sectionForPath(location.pathname) ?? "requests",
  );
  const [listCollapsed, setListCollapsed] = useState(false);

  useEffect(() => {
    const fromPath = sectionForPath(location.pathname);
    if (fromPath) setActive(fromPath);
  }, [location.pathname]);

  const select = (id: SectionId) => {
    const section = SECTIONS.find((s) => s.id === id)!;
    if (section.route) {
      navigate(section.route);
      return;
    }
    if (id === active) {
      setListCollapsed((collapsed) => !collapsed);
    } else {
      setActive(id);
      setListCollapsed(false);
    }
  };

  return { active, select, listCollapsed };
}
