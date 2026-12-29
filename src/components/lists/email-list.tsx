import { useMemo, useState } from "react";
import {
  Code,
  EmptyState,
  ResourceList,
  ResourceListItem,
  StateTag,
  Text,
  TextLink,
  Timestamp,
} from "@/design-system";
import { useResourceList, useServerConfig } from "@/dashboard/hooks";
import type { Email } from "@/emails/schema";
import { useSSEContext } from "@/util/hooks/use-sse";
import { ListActionsMenu } from "./list-actions-menu";
import { ShowArchivedSwitch } from "./show-archived-switch";
import { useStoredFlag } from "./use-stored-flag";

export function EmailList() {
  const [showArchived, setShowArchived] = useStoredFlag("showArchivedEmails");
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

  return (
    <ResourceList
      title="Emails"
      items={filtered}
      getKey={(email) => email.id}
      estimateRowHeight={56}
      renderItem={(email) => (
        <ResourceListItem
          to={`/emails/${email.id}`}
          dimmed={!!email.archived_timestamp}
          primary={email.subject ?? "(no subject)"}
          secondary={email.header_from ?? (email.mail_from || "(no sender)")}
          meta={
            <Timestamp value={email.received_timestamp} variant="compact" />
          }
          trailing={
            email.archived_timestamp ? <StateTag state="archived" /> : undefined
          }
        />
      )}
      search={searchQuery}
      onSearch={setSearchQuery}
      searchLabel="Search emails"
      connection={connectionState}
      loading={isLoading}
      notice={
        serverConfig && !serverConfig.smtpEnabled ? (
          <Text tone="muted">
            Receiving email is turned off. Set{" "}
            <Code>WTT_SMTP_ENABLED=true</Code> and restart to turn it on. See{" "}
            <TextLink to="?manual=emails">the Emails documentation</TextLink>.
          </Text>
        ) : undefined
      }
      toolbar={
        <ListActionsMenu
          label="Email list actions"
          resource="emails"
          noun="emails"
          navigateHomeAfter="archive"
          count={activeCount}
          hasItems={activeCount > 0}
          deleteTitle="Delete All Emails"
          deleteBody={`This will permanently delete ${activeCount} active email${activeCount !== 1 ? "s" : ""}. This action cannot be undone.`}
        />
      }
      filters={
        <ShowArchivedSwitch checked={showArchived} onChange={setShowArchived} />
      }
      empty={
        <EmptyState
          title={
            emails && emails.length > 0 && searchQuery.trim()
              ? `No emails found matching "${searchQuery}"`
              : "No emails yet."
          }
        />
      }
    />
  );
}
