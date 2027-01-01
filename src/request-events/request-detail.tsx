import type { ReactNode } from "react";
import {
  Columns,
  KeyValueList,
  MethodPath,
  Page,
  PairTable,
  Section,
  StateTag,
  StatusCode,
  Timestamp,
} from "@/design-system";
import { EncodedPayloadDisplay } from "@/components/payload/encoded-payload-display";
import { findContentTypeHeader } from "@/util/mime";
import { HeadersTable } from "./headers-table";
import { Http2InfoSection } from "./http2-info-section";
import type { RequestEvent } from "./schema";
import { TlsInfoSection } from "./tls-info-section";

interface RequestDetailProps {
  request: RequestEvent;
  actions?: ReactNode;
  /** Shown above the request/response columns (handler executions). */
  children?: ReactNode;
}

/** A captured request and its response. */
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
        <MethodPath
          method={request.request_method}
          path={request.request_url}
        />
      }
      titleAside={
        <>
          <StatusCode
            code={request.response_status}
            text={request.response_status_message}
          />
          {request.status !== "complete" && (
            <StateTag
              state={request.status === "error" ? "error" : "running"}
            />
          )}
          {request.type === "outbound" && <StateTag state="outbound" />}
          {request.archived_timestamp && <StateTag state="archived" />}
        </>
      }
      actions={actions}
      meta={
        <KeyValueList
          columns={2}
          items={[
            {
              label: "Received",
              value: <Timestamp value={request.request_timestamp} />,
            },
            {
              label: "Responded",
              value: <Timestamp value={request.response_timestamp} />,
            },
            {
              label: "Duration",
              value: `${
                (request.response_timestamp ?? Date.now()) -
                request.request_timestamp
              } ms`,
            },
            request.http_version && {
              label: "Protocol",
              value: `HTTP/${request.http_version}`,
            },
          ]}
        />
      }
    >
      {children}
      {request.http2_info && <Http2InfoSection info={request.http2_info} />}
      {request.tls_info && <TlsInfoSection info={request.tls_info} />}
      <Section level={2}>
        <Columns>
          <div>
            <Section title="Request" level={2}>
              <Section title="Headers">
                <HeadersTable
                  headers={requestHeaders}
                  requestBody={requestBody}
                />
              </Section>
              {queryParams.length > 0 && (
                <Section title="Query parameters">
                  <PairTable pairs={queryParams} />
                </Section>
              )}
              <Section title="Body">
                <EncodedPayloadDisplay
                  key={request.id}
                  content={requestBody}
                  encoded={request.request_body_encoded}
                  headers={requestHeaders}
                  title="request body"
                  requestId={request.id}
                  contentType={findContentTypeHeader(requestHeaders)}
                />
              </Section>
            </Section>
          </div>
          <div>
            <Section title="Response" level={2}>
              <Section title="Headers">
                <HeadersTable headers={responseHeaders} />
              </Section>
              <Section title="Body">
                <EncodedPayloadDisplay
                  key={request.id}
                  content={responseBody}
                  encoded={request.response_body_encoded}
                  headers={responseHeaders}
                  title="response body"
                  requestId={request.id}
                  contentType={findContentTypeHeader(responseHeaders)}
                />
              </Section>
            </Section>
          </div>
        </Columns>
      </Section>
    </Page>
  );
}
