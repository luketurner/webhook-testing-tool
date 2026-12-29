import type { ReactNode } from "react";
import {
  EmptyState,
  KeyValueList,
  MethodTag,
  Page,
  Row,
  Section,
  StatusCode,
  Text,
  Timestamp,
} from "@/design-system";
import { PayloadDisplay } from "@/components/payload/payload-display";
import { RunStatus } from "@/components/run-status";
import type { RequestEvent } from "@/request-events/schema";
import { findContentTypeHeader } from "@/util/mime";
import { HeadersTable } from "./headers-table";
import { Http2InfoSection } from "./http2-info-section";
import { NameValueTable } from "./name-value-table";
import { TlsInfoSection } from "./tls-info-section";

interface RequestDetailProps {
  request: RequestEvent;
  actions?: ReactNode;
  /** Extra sections after the summary, e.g. handler executions. */
  children?: ReactNode;
}

/** A captured request and its response, written out like a report. */
export function RequestDetail({
  request,
  actions,
  children,
}: RequestDetailProps) {
  const requestBody = request.request_body ?? "";
  const responseBody = request.response_body ?? "";
  const requestHeaders = request.request_headers ?? [];
  const responseHeaders = request.response_headers ?? [];
  const queryParams = request.request_query_params ?? [];

  return (
    <Page
      title={
        <Row gap={4} wrap>
          <MethodTag method={request.request_method} size="inherit" />
          <Text as="span" size="inherit" mono breakAll>
            {request.request_url}
          </Text>
        </Row>
      }
      status={
        request.response_status ? (
          <StatusCode
            size="inherit"
            code={request.response_status}
            text={request.response_status_message}
          />
        ) : (
          <RunStatus status={request.status} />
        )
      }
      actions={actions}
      meta={
        <KeyValueList
          columns={2}
          items={[
            {
              label: "Request time",
              value: <Timestamp value={request.request_timestamp} />,
            },
            {
              label: "Response time",
              value: <Timestamp value={request.response_timestamp} />,
            },
            {
              label: "Duration",
              value: `${(request.response_timestamp ?? Date.now()) - request.request_timestamp}ms`,
              mono: true,
            },
            { label: "Status", value: <RunStatus status={request.status} /> },
            {
              label: "Protocol",
              value: request.http_version
                ? `HTTP/${request.http_version}`
                : null,
              mono: true,
            },
            {
              label: "Direction",
              value: request.type === "outbound" ? "Outbound" : "Inbound",
            },
          ]}
        />
      }
    >
      {children}

      <Section title="Request">
        <Section title="Headers" level="minor">
          {requestHeaders.length > 0 ? (
            <HeadersTable
              label="Request headers"
              headers={requestHeaders}
              requestBody={requestBody}
            />
          ) : (
            <EmptyState title="No headers." />
          )}
        </Section>
        {queryParams.length > 0 && (
          <Section title="Query Parameters" level="minor">
            <NameValueTable label="Query parameters" pairs={queryParams} />
          </Section>
        )}
        <Section title="Body" level="minor">
          <PayloadDisplay
            content={requestBody}
            title="request body"
            requestId={request.id}
            contentType={findContentTypeHeader(request.request_headers)}
          />
        </Section>
      </Section>

      <Section title="Response">
        <Section title="Headers" level="minor">
          {responseHeaders.length > 0 ? (
            <HeadersTable label="Response headers" headers={responseHeaders} />
          ) : (
            <EmptyState title="No headers." />
          )}
        </Section>
        <Section title="Body" level="minor">
          <PayloadDisplay
            content={responseBody}
            title="response body"
            requestId={request.id}
            contentType={findContentTypeHeader(responseHeaders)}
          />
        </Section>
      </Section>

      {request.http2_info && <Http2InfoSection info={request.http2_info} />}
      {request.tls_info && <TlsInfoSection info={request.tls_info} />}
    </Page>
  );
}
