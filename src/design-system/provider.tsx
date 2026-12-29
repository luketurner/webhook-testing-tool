import type { ReactNode } from "react";
import { RouterProvider } from "react-aria-components";
import { useHref, useNavigate, type To } from "react-router";
import { ToastRegion } from "./toast-region";

declare module "react-aria-components" {
  interface RouterConfig {
    href: To;
  }
}

/**
 * Lets design-system links and menu items navigate with react-router (so
 * hrefs come out as HashRouter "#/..." paths), and mounts the toast region.
 * Must render inside the router.
 */
export function DesignSystemProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  return (
    <RouterProvider navigate={(to) => navigate(to)} useHref={useHref}>
      {children}
      <ToastRegion />
    </RouterProvider>
  );
}
