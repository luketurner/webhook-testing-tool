import {
  Button,
  Columns,
  CopyButton,
  DataTable,
  EmptyState,
  MethodTag,
  Page,
  Section,
  StatusCode,
  StateTag,
  Text,
  TextLink,
} from "@/design-system";
import { useResourceList, useServerUrls } from "@/dashboard/hooks";
import type { Handler } from "@/handlers/schema";
import { useInfiniteRequests } from "@/request-events/use-infinite-requests";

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

  const endpoints: [string, string][] = [
    ["Webhook (HTTP)", httpUrl],
    [
      h2Enabled ? "Webhook (HTTPS, HTTP/1.1 + HTTP/2)" : "Webhook (HTTPS)",
      httpsUrl || "N/A",
    ],
    ["TCP", tcpHost],
    ...(smtpHost ? [["Email (SMTP)", smtpHost] as [string, string]] : []),
  ];

  return (
    <Page
      title="Webhook Testing Tool"
      actions={
        <>
          <Button icon="send-message" to="/requests/new">
            Send test request
          </Button>
          <Button icon="plus" to="/handlers/new">
            Create handler
          </Button>
        </>
      }
    >
      <Section title="Endpoints">
        <DataTable
          hideHeader
          rows={endpoints}
          columns={[
            {
              key: "name",
              header: "Endpoint",
              width: "40%",
              render: ([name]) => name,
            },
            {
              key: "address",
              header: "Address",
              mono: true,
              render: ([, address]) => address,
            },
            {
              key: "copy",
              header: "",
              width: "44px",
              align: "right",
              render: ([name, address]) =>
                address === "N/A" ? null : (
                  <CopyButton value={address} label={`${name} address`} />
                ),
            },
          ]}
        />
      </Section>
      <Columns>
        <Section title="Recent requests">
          <DataTable
            hideHeader
            rows={recentRequests}
            getRowKey={(r) => r.id}
            empty={
              <EmptyState
                title="No requests yet"
                action={
                  <Button
                    variant="primary"
                    icon="send-message"
                    to="/requests/new"
                  >
                    Send first request
                  </Button>
                }
              />
            }
            columns={[
              {
                key: "method",
                header: "Method",
                width: "64px",
                render: (r) => <MethodTag method={r.request_method} />,
              },
              {
                key: "path",
                header: "Path",
                render: (r) => (
                  <TextLink to={`/requests/${r.id}`}>
                    <Text mono>{r.request_url}</Text>
                  </TextLink>
                ),
              },
              {
                key: "status",
                header: "Status",
                width: "64px",
                align: "right",
                render: (r) =>
                  r.status === "complete" ? (
                    <StatusCode code={r.response_status} />
                  ) : (
                    <StateTag state={r.status} />
                  ),
              },
            ]}
          />
        </Section>
        <Section title="Active handlers">
          <DataTable
            hideHeader
            rows={activeHandlers}
            getRowKey={(h) => h.id}
            empty={
              <EmptyState
                title="No active handlers"
                action={
                  <Button variant="primary" icon="plus" to="/handlers/new">
                    Create first handler
                  </Button>
                }
              />
            }
            columns={[
              {
                key: "name",
                header: "Name",
                render: (h) => (
                  <TextLink to={`/handlers/${h.id}`}>{h.name}</TextLink>
                ),
              },
              {
                key: "route",
                header: "Route",
                render: (h) => (
                  <>
                    <MethodTag method={h.method} /> <Text mono>{h.path}</Text>
                  </>
                ),
              },
            ]}
          />
        </Section>
      </Columns>
    </Page>
  );
};
