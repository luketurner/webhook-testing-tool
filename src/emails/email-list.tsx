import { useMemo, useState } from "react";
import {
  Notice,
  ResourceList,
  ResourceListItem,
  StateTag,
  TextLink,
  Timestamp,
  Mono,
} from "@/design-system";
import { useResourceList, useServerConfig } from "@/dashboard/hooks";
import { ArchivedFilter } from "@/dashboard/lists/archived-filter";
import { BulkActionsMenu } from "@/dashboard/lists/bulk-actions-menu";
import { useBulkActions } from "@/dashboard/lists/use-bulk-actions";
import { useShowArchived } from "@/dashboard/lists/use-show-archived";
import { useSSEContext } from "@/util/hooks/use-sse";
import type { Email } from "./schema";

/** The Emails list pane. */
export function EmailList() {
  const [showArchived, setShowArchived] = useShowArchived("showArchivedEmails");
  const [searchQuery, setSearchQuery] = useState("");
  const { connectionState } = useSSEContext();
  const { data: serverConfig } = useServerConfig();
  const { data: emails, isLoading } = useResourceList<Email>("emails", {
    includeArchived: showArchived,
  });

  const filtered = useMemo(() => {
    const query = searchQuery.toLowerCase().trim();
    if (!emails || !query) return emails ?? [];
    return emails.filter((email) =>
      [
        email.subject,
        email.header_from,
        email.header_to,
        email.mail_from,
        ...email.rcpt_to,
      ].some((value) => value?.toLowerCase().includes(query)),
    );
  }, [emails, searchQuery]);

  const activeCount = emails?.filter((e) => !e.archived_timestamp).length ?? 0;
  const bulk = useBulkActions({
    resource: "emails",
    noun: "emails",
    queryKey: "emails",
    homeAfterArchive: true,
  });

  return (
    <ResourceList
      title="Emails"
      items={filtered}
      getKey={(email) => email.id}
      search={searchQuery}
      onSearch={setSearchQuery}
      searchPlaceholder="Search emails"
      connection={connectionState}
      loading={isLoading}
      empty={
        searchQuery.trim() && emails?.length
          ? `No emails match "${searchQuery}".`
          : "No emails yet."
      }
      notice={
        serverConfig &&
        !serverConfig.smtpEnabled && (
          <Notice>
            Receiving email is turned off. Set{" "}
            <Mono>WTT_SMTP_ENABLED=true</Mono> and restart to turn it on. See{" "}
            <TextLink to={{ search: "?manual=emails" }}>
              the Emails documentation
            </TextLink>
            .
          </Notice>
        )
      }
      toolbar={
        <BulkActionsMenu
          label="Email list actions"
          confirmTitle="Delete all emails?"
          confirmBody={`This permanently deletes ${activeCount} active email${activeCount === 1 ? "" : "s"}. It can't be undone.`}
          count={activeCount}
          disabled={activeCount === 0}
          actions={bulk}
        />
      }
      filters={
        <ArchivedFilter
          id="show-archived-emails"
          checked={showArchived}
          onChange={setShowArchived}
        />
      }
      renderItem={(email) => (
        <ResourceListItem
          to={`/emails/${email.id}`}
          dimmed={!!email.archived_timestamp}
          primary={email.subject ?? "(no subject)"}
          meta={
            <Timestamp value={email.received_timestamp} interactive={false} />
          }
          secondary={email.header_from ?? (email.mail_from || "(no sender)")}
          trailing={email.archived_timestamp && <StateTag state="archived" />}
        />
      )}
    />
  );
}
