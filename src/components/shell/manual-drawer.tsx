import type { MouseEvent } from "react";
import { Drawer, ErrorMessage, Prose, Spinner } from "@/design-system";
import { useManualPage } from "@/dashboard/hooks";
import { manualPageTitle } from "./manual-pages";
import { useManual } from "./use-manual";

/** Shows the manual page named by the `manual` query parameter. */
export function ManualDrawer() {
  const manual = useManual();
  const { data: content, isLoading, error } = useManualPage(manual.page);

  // Links between manual pages are relative markdown links so they also
  // resolve on GitHub. The renderer tags them with data-manual-page; the href
  // itself would navigate away from the HashRouter route.
  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    const link = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-manual-page]",
    );
    if (!link?.dataset.manualPage) return;
    event.preventDefault();
    manual.open(link.dataset.manualPage);
  };

  return (
    <Drawer
      open={!!manual.page}
      onOpenChange={(open) => !open && manual.close()}
      title={manual.page ? manualPageTitle(manual.page) : "Manual"}
    >
      {isLoading ? (
        <Spinner />
      ) : error ? (
        <ErrorMessage error={error.message || "Manual page not found"} />
      ) : content ? (
        <Prose html={content} onClick={handleClick} />
      ) : null}
    </Drawer>
  );
}
