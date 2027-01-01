import type { BreadcrumbItem } from "@/design-system";
import { filesRoute } from "./files-location";
import { ROOT_PATH } from "./path";

/**
 * Breadcrumbs from the root ("Files") down to `path`. The last item links only
 * when `linkLast` is set (e.g. the page shows a file inside it).
 */
export function folderBreadcrumbs(
  path: string,
  linkLast: boolean,
): BreadcrumbItem[] {
  const segments = path === ROOT_PATH ? [] : path.slice(1).split("/");
  const items: BreadcrumbItem[] = [
    { label: "Files", to: filesRoute(ROOT_PATH) },
  ];
  segments.forEach((segment, index) => {
    items.push({
      label: segment,
      to: filesRoute(`/${segments.slice(0, index + 1).join("/")}`),
    });
  });
  if (!linkLast) delete items[items.length - 1].to;
  return items;
}
