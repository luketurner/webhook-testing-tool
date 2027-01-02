import { useResourceList } from "@/dashboard/hooks";
import { useShowArchived } from "@/dashboard/lists/use-show-archived";
import type { Email } from "@/emails/schema";
import { SectionIndexPage } from "./section-index-page";

/** `#/emails`: opens the newest email. */
export function EmailsIndexPage() {
  const [showArchived] = useShowArchived("showArchivedEmails");
  const {
    data: emails,
    isLoading,
    error,
  } = useResourceList<Email>("emails", {
    includeArchived: showArchived,
  });
  return (
    <SectionIndexPage
      basePath="/emails"
      items={emails}
      loading={isLoading}
      error={error}
      showArchived={showArchived}
      emptyTitle="You have no emails."
    />
  );
}
