import type { ReactNode } from "react";
import {
  KeyValueList,
  MethodTag,
  Page,
  Section,
  StateTag,
  StatusCode,
  Tabs,
  Text,
  Timestamp,
  type TabItem,
} from "@/design-system";
import type { RequestEvent } from "@/request-events/schema";
import { findContentTypeHeader } from "@/util/mime";
import { HeadersTable } from "./headers-table";
import { Http2Info } from "./http2-info";
import { KvTable } from "./kv-table";
import { PayloadView } from "./payload-view";
import { TlsInfo } from "./tls-info";

interface RequestEventViewProps {
  request: RequestEvent;
  actions?: ReactNode;
  /** Extra tags after the title, e.g. "Shared". */
  tags?: ReactNode;
  /** Extra tabs, e.g. handler executions. */
  extraTabs?: TabItem[];
}

/** A captured request and its response: header with timings, then tabs. */
export function RequestEventView({
  request,
  actions,
  tags,
  extraTabs = [],
}: RequestEventViewProps) {
  const requestBody = request.request_body ?? "";
  const responseBody = request.response_body ?? "";
  const duration =
    (request.response_timestamp ?? Date.now()) - request.request_timestamp;
  const query = request.request_query_params ?? [];

  const tabs: TabItem[] = [
    {
      value: "request",
      label: "Request",
      content: (
        <>
          <Section title="Headers">
            <HeadersTable
              headers={request.request_headers ?? []}
              requestBody={requestBody}
              empty="No headers."
            />
          </Section>
          {query.length > 0 && (
            <Section title="Query parameters">
              <KvTable entries={query} />
            </Section>
          )}
          <Section title="Body">
            <PayloadView
              content={requestBody}
              title="request body"
              requestId={request.id}
              contentType={findContentTypeHeader(request.request_headers)}
            />
          </Section>
        </>
      ),
    },
    {
      value: "response",
      label: "Response",
      content: (
        <>
          <Section title="Headers">
            <HeadersTable
              headers={request.response_headers ?? []}
              empty="No headers."
            />
          </Section>
          <Section title="Body">
            <PayloadView
              content={responseBody}
              title="response body"
              requestId={request.id}
              contentType={findContentTypeHeader(
                request.response_headers ?? [],
              )}
            />
          </Section>
        </>
      ),
    },
    ...extraTabs,
  ];

  if (request.tls_info || request.http2_info) {
    tabs.push({
      value: "connection",
      label: "Connection",
      content: (
        <>
          {request.http2_info && <Http2Info info={request.http2_info} />}
          {request.tls_info && <TlsInfo info={request.tls_info} />}
        </>
      ),
    });
  }

  return (
    <Page
      title={
        <>
          <MethodTag method={request.request_method} />
          <Text mono>{request.request_url}</Text>
        </>
      }
      tags={
        <>
          {request.status === "complete" ? null : (
            <StateTag state={request.status} />
          )}
          {request.type === "outbound" && <StateTag state="outbound" />}
          {request.archived_timestamp && <StateTag state="archived" />}
          {tags}
        </>
      }
      actions={actions}
      meta={
        <KeyValueList
          layout="inline"
          items={[
            {
              label: "Status",
              value: (
                <StatusCode
                  code={request.response_status}
                  text={request.response_status_message}
                />
              ),
            },
            {
              label: "Received",
              value: <Timestamp value={request.request_timestamp} />,
            },
            {
              label: "Responded",
              value: <Timestamp value={request.response_timestamp} />,
            },
            { label: "Duration", value: `${duration} ms`, mono: true },
            ...(request.http_version
              ? [
                  {
                    label: "Protocol",
                    value: `HTTP/${request.http_version}`,
                    mono: true,
                  },
                ]
              : []),
          ]}
        />
      }
    >
      <Tabs label="Request details" items={tabs} />
    </Page>
  );
}
