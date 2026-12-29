import type { MouseEvent } from "react";
import { useSearchParams } from "react-router";
import { Drawer, ErrorMessage, HtmlContent, Spinner } from "@/design-system";
import { useManualPage } from "@/dashboard/hooks";

/** The manual, in a right-side drawer driven by the `manual` query param. */
export function ManualDrawer() {
  const [searchParams, setSearchParams] = useSearchParams();
  const manualPage = searchParams.get("manual");
  const { data: content, isLoading, error } = useManualPage(manualPage);

  const close = () => {
    searchParams.delete("manual");
    setSearchParams(searchParams);
  };

  // Links between manual pages are relative markdown links (so they also work
  // on GitHub). The renderer tags them with data-manual-page; following the
  // href would leave the HashRouter route.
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
    <Drawer open={!!manualPage} onOpenChange={(open) => !open && close()}>
      {isLoading ? (
        <Spinner />
      ) : error ? (
        <ErrorMessage error={error.message || "Manual page not found"} />
      ) : content ? (
        <HtmlContent html={content} onClick={handleClick} />
      ) : null}
    </Drawer>
  );
}
