import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  EmptyState,
  ResourceList,
  ResourceListItem,
  Switch,
  Text,
  TextLink,
  Timestamp,
} from "@/design-system";
import { useResourceList, useServerConfig } from "@/dashboard/hooks";
import type { Email } from "@/emails/schema";
import { useSSEContext } from "@/util/hooks/use-sse";
import { BulkActionsMenu } from "./bulk-actions-menu";
import { toConnectionState } from "./connection-state";
import { useShowArchived } from "./use-show-archived";

function matches(email: Email, query: string) {
  return [
    email.subject,
    email.header_from,
    email.header_to,
    email.mail_from,
    ...email.rcpt_to,
  ].some((value) => value?.toLowerCase().includes(query));
}

export function EmailList() {
  const [showArchived, setShowArchived] = useShowArchived("showArchivedEmails");
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const { connectionState } = useSSEContext();
  const { data: serverConfig } = useServerConfig();
  const { data: emails, isLoading } = useResourceList<Email>("emails", {
    includeArchived: showArchived,
  });

  const query = search.toLowerCase().trim();
  const filtered = useMemo(
    () =>
      query ? (emails ?? []).filter((e) => matches(e, query)) : (emails ?? []),
    [emails, query],
  );
  const activeCount = emails?.filter((e) => !e.archived_timestamp).length ?? 0;

  return (
    <ResourceList
      title="Emails"
      connection={toConnectionState(connectionState)}
      search={search}
      onSearch={setSearch}
      searchPlaceholder="Search emails"
      toolbar={
        <BulkActionsMenu
          label="Email list actions"
          resource="emails"
          noun="emails"
          count={activeCount}
          disabled={activeCount === 0}
          confirmTitle="Delete All Emails"
          confirmBody={`This will permanently delete ${activeCount} active email${activeCount !== 1 ? "s" : ""}. This action cannot be undone.`}
          onArchived={() => navigate("/")}
        />
      }
      filters={
        <Switch
          label="Show archived"
          checked={showArchived}
          onCheckedChange={setShowArchived}
        />
      }
      notice={
        serverConfig && !serverConfig.smtpEnabled ? (
          <>
            Receiving email is turned off. Set{" "}
            <Text mono>WTT_SMTP_ENABLED=true</Text> and restart to turn it on.
            See{" "}
            <TextLink to={{ search: "?manual=emails" }}>
              the Emails documentation
            </TextLink>
            .
          </>
        ) : undefined
      }
      rowHeight={46}
      items={filtered}
      getKey={(e) => e.id}
      getTo={(e) => `/emails/${e.id}`}
      renderItem={(email) => (
        <ResourceListItem
          to={`/emails/${email.id}`}
          muted={!!email.archived_timestamp}
          primary={email.subject ?? "(no subject)"}
          meta={
            <Timestamp
              value={email.received_timestamp}
              interactive={false}
              format="compact"
            />
          }
          secondary={email.header_from ?? (email.mail_from || "(no sender)")}
        />
      )}
      loading={isLoading}
      empty={
        <EmptyState
          title={
            emails && emails.length > 0 && query
              ? `No emails match "${search}"`
              : "No emails yet."
          }
        />
      }
    />
  );
}
