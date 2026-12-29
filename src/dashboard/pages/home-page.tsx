import { Plus } from "lucide-react";
import {
  Button,
  Columns,
  DataTable,
  EmptyState,
  KeyValueList,
  MethodTag,
  Page,
  Row,
  Section,
  StatusCode,
  TextLink,
} from "@/design-system";
import { RunStatus } from "@/components/run-status";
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

  return (
    <Page title="Webhook Testing Tool">
      <Section title="Listening on">
        <KeyValueList
          items={[
            { label: "Webhook (HTTP)", value: httpUrl, mono: true },
            {
              label: h2Enabled
                ? "Webhook (HTTPS, HTTP/1.1 + HTTP/2)"
                : "Webhook (HTTPS)",
              value: httpsUrl || "N/A",
              mono: true,
            },
            { label: "TCP", value: tcpHost, mono: true },
            ...(smtpHost
              ? [{ label: "Email (SMTP)", value: smtpHost, mono: true }]
              : []),
          ]}
        />
        <Row gap={2}>
          <Button size="sm" to="/requests/new">
            Send Test Request
          </Button>
          <Button size="sm" to="/handlers/new">
            Create Handler
          </Button>
        </Row>
      </Section>

      <Columns>
        <Section title="Recent Requests">
          {recentRequests.length === 0 ? (
            <EmptyState
              title="No requests yet"
              action={
                <Button variant="primary" icon={Plus} to="/requests/new">
                  Send First Request
                </Button>
              }
            />
          ) : (
            <DataTable
              label="Recent requests"
              rows={recentRequests}
              getKey={(r) => r.id}
              columns={[
                {
                  id: "method",
                  label: "Method",
                  shrink: true,
                  render: (r) => <MethodTag method={r.request_method} />,
                },
                {
                  id: "path",
                  label: "Path",
                  mono: true,
                  render: (r) => (
                    <TextLink to={`/requests/${r.id}`}>
                      {r.request_url}
                    </TextLink>
                  ),
                },
                {
                  id: "status",
                  label: "Status",
                  shrink: true,
                  align: "end",
                  render: (r) =>
                    r.response_status ? (
                      <StatusCode code={r.response_status} />
                    ) : (
                      <RunStatus status={r.status} />
                    ),
                },
              ]}
            />
          )}
        </Section>

        <Section title="Active Handlers">
          {activeHandlers.length === 0 ? (
            <EmptyState
              title="No active handlers"
              action={
                <Button variant="primary" icon={Plus} to="/handlers/new">
                  Create First Handler
                </Button>
              }
            />
          ) : (
            <DataTable
              label="Active handlers"
              rows={activeHandlers}
              getKey={(h) => h.id}
              columns={[
                {
                  id: "name",
                  label: "Name",
                  render: (h) => (
                    <TextLink to={`/handlers/${h.id}`}>{h.name}</TextLink>
                  ),
                },
                {
                  id: "method",
                  label: "Method",
                  shrink: true,
                  render: (h) => <MethodTag method={h.method} />,
                },
                {
                  id: "path",
                  label: "Path",
                  mono: true,
                  render: (h) => h.path,
                },
              ]}
            />
          )}
        </Section>
      </Columns>
    </Page>
  );
};
