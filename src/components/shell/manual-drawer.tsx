import type { MouseEvent } from "react";
import { useSearchParams } from "react-router";
import { Drawer, EmptyState, LoadingState, Prose } from "@/design-system";
import { useManualPage } from "@/dashboard/hooks";

/** Shows the manual page named by the ?manual= query parameter. */
export function ManualDrawer() {
  const [searchParams, setSearchParams] = useSearchParams();
  const manualPage = searchParams.get("manual");

  const { data: content, isLoading, error } = useManualPage(manualPage);

  const handleClose = () => {
    searchParams.delete("manual");
    setSearchParams(searchParams);
  };

  // Links between manual pages are relative markdown links (so they also
  // resolve on GitHub). The renderer tags them with data-manual-page; the
  // href itself would navigate away from the HashRouter route.
  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    const link = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-manual-page]",
    );
    if (!link) return;
    event.preventDefault();
    searchParams.set("manual", link.dataset.manualPage!);
    setSearchParams(searchParams);
  };

  return (
    <Drawer
      open={!!manualPage}
      onOpenChange={(open) => !open && handleClose()}
      title="Manual"
    >
      {isLoading ? (
        <LoadingState />
      ) : error ? (
        <EmptyState padded title={error.message || "Manual page not found"} />
      ) : content ? (
        <Prose html={content} onClick={handleClick} />
      ) : null}
    </Drawer>
  );
}
