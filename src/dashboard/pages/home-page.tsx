import {
  Button,
  Columns,
  CopyButton,
  EmptyState,
  Inline,
  KeyValueList,
  LinkList,
  MethodPath,
  Mono,
  Text,
  Page,
  Plus,
  Section,
  StatusCode,
} from "@/design-system";
import { useResourceList, useServerUrls } from "@/dashboard/hooks";
import type { Handler } from "@/handlers/schema";
import { useInfiniteRequests } from "@/request-events/use-infinite-requests";

function Endpoint({ value }: { value: string | null | undefined }) {
  if (!value)
    return (
      <Text as="span" muted>
        Not enabled
      </Text>
    );
  return (
    <Inline gap="sm" wrap={false}>
      <Mono>{value}</Mono>
      <CopyButton value={value} successMessage="Copied" />
    </Inline>
  );
}

export const HomePage = () => {
  const { data: requestsData } = useInfiniteRequests({
    includeArchived: false,
    search: "",
  });
  const { data: handlers } = useResourceList<Handler>("handlers");
  const { httpUrl, httpsUrl, h2Enabled, tcpHost, smtpHost } = useServerUrls();

  const recentRequests = requestsData?.pages[0]?.events.slice(0, 5) ?? [];
  const activeHandlers =
    handlers?.filter((h) => h.code && h.code.trim() !== "") || [];

  return (
    <Page
      title="Overview"
      actions={
        <>
          <Button to="/requests/new">Send test request</Button>
          <Button variant="primary" icon={Plus} to="/handlers/new">
            Create handler
          </Button>
        </>
      }
    >
      <Section title="Endpoints" level={2}>
        <KeyValueList
          items={[
            { label: "Webhook (HTTP)", value: <Endpoint value={httpUrl} /> },
            {
              label: h2Enabled
                ? "Webhook (HTTPS, HTTP/1.1 + HTTP/2)"
                : "Webhook (HTTPS)",
              value: <Endpoint value={httpsUrl} />,
            },
            { label: "TCP", value: <Endpoint value={tcpHost} /> },
            smtpHost && {
              label: "Email (SMTP)",
              value: <Endpoint value={smtpHost} />,
            },
          ]}
        />
      </Section>
      <Section level={2}>
        <Columns>
          <Section title="Recent requests">
            {recentRequests.length === 0 ? (
              <EmptyState
                title="No requests yet."
                action={
                  <Button size="xs" to="/requests/new">
                    Send a test request
                  </Button>
                }
              />
            ) : (
              <LinkList
                items={recentRequests.map((request) => ({
                  key: request.id,
                  to: `/requests/${request.id}`,
                  primary: (
                    <MethodPath
                      method={request.request_method}
                      path={request.request_url}
                    />
                  ),
                  trailing: <StatusCode code={request.response_status} />,
                }))}
              />
            )}
          </Section>
          <Section title="Active handlers">
            {activeHandlers.length === 0 ? (
              <EmptyState
                title="No handlers yet."
                action={
                  <Button size="xs" to="/handlers/new">
                    Create a handler
                  </Button>
                }
              />
            ) : (
              <LinkList
                items={activeHandlers.map((handler) => ({
                  key: handler.id,
                  to: `/handlers/${handler.id}`,
                  primary: handler.name || "Unnamed handler",
                  trailing: (
                    <MethodPath method={handler.method} path={handler.path} />
                  ),
                }))}
              />
            )}
          </Section>
        </Columns>
      </Section>
    </Page>
  );
};
