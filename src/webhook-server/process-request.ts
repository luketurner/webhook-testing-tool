import "@/server-only";
import type {
  RequestEvent,
  RequestEventStatus,
  TLSInfo,
} from "@/request-events/schema";
import type { Http2Info } from "@/request-events/http2-info";
import { createRequestEvent, updateRequestEvent } from "@/request-events/model";
import { appEvents } from "@/db/events";
import { handleRequest } from "./handle-request";
import { isAbortSocketError } from "./errors";
import { randomUUID } from "@/util/uuid";
import { now } from "@/util/datetime";
import { fromBufferLike, type Base64 } from "@/util/base64";
import { toLoggedBody } from "@/util/decode-body";
import type { KVList } from "@/util/kv-list";

export interface NormalizedRequest {
  /** Whatever method the client sent; any HTTP token is recorded. */
  method: string;
  url: string;
  headers: KVList<string>;
  queryParams: KVList<string>;
  /** Decoded, if it had a Content-Encoding that could be undone. */
  body: Base64 | null;
  /** The body as sent, only when `body` is it decoded. */
  bodyEncoded?: Base64 | null;
  httpVersion: string;
  tlsInfo: TLSInfo | null;
  http2Info: Http2Info | null;
  /**
   * DER client certificate chain, leaf first. In memory only (never stored);
   * used for per-handler client certificate checks.
   */
  clientCertChain?: Buffer[] | null;
}

export type ResponseOutcome =
  | { kind: "abort" }
  | { kind: "raw"; data: string }
  | {
      kind: "http";
      status: number;
      headers: KVList<string>;
      body: Buffer | null;
    };

export interface SentResponse {
  status: number | null;
  statusMessage: string | null;
  headers: KVList<string>;
  body: Buffer | null;
}

/**
 * A transport adapter. `send` performs the write and resolves with what was
 * ACTUALLY transmitted, which is not always what the handler asked for
 * (Express adds content-length, etag, etc.).
 */
export interface Responder {
  send(outcome: ResponseOutcome): Promise<SentResponse>;
}

export const EMPTY_SENT: SentResponse = {
  status: null,
  statusMessage: null,
  headers: [],
  body: null,
};

interface RawSocketResponse {
  _socketRawData?: string;
}

// AIDEV-NOTE: Single owner of the RequestEvent lifecycle for every transport.
// Express (HTTP/1.x) and the HTTP/2 stream handler both funnel through here.
export async function processRequest(
  normalized: NormalizedRequest,
  responder: Responder,
): Promise<void> {
  const event: RequestEvent = {
    id: randomUUID(),
    type: "inbound",
    status: "running",
    request_url: normalized.url,
    request_method: normalized.method,
    request_timestamp: now(),
    request_body: normalized.body,
    request_body_encoded: normalized.bodyEncoded ?? null,
    request_headers: normalized.headers,
    request_query_params: normalized.queryParams,
    tls_info: normalized.tlsInfo,
    http_version: normalized.httpVersion,
    http2_info: normalized.http2Info,
  };

  // AIDEV-NOTE: If the event can't be saved (it fails validation, or the
  // database refuses it), there is nothing to update afterwards. The client
  // still gets an answer.
  try {
    const createdEvent = createRequestEvent(event);
    appEvents.emit("request:created", createdEvent);
  } catch (error) {
    console.error("Failed to record request:", error);
    await sendErrorResponse(responder);
    return;
  }

  let status: RequestEventStatus = "complete";
  let sent: SentResponse;
  try {
    const [error, response] = await handleRequest(event, {
      clientCertChain: normalized.clientCertChain ?? null,
    });
    sent = await responder.send(toResponseOutcome(error, response));
  } catch (error) {
    console.error("Error processing request:", error);
    status = "error";
    sent = await sendErrorResponse(responder);
  }

  // AIDEV-NOTE: A handler can send a compressed body, e.g. one from
  // forward(). The client got it as sent, but the log stores it decoded too.
  const { decoded, encoded } = toLoggedBody(
    sent.body ?? Buffer.alloc(0),
    sent.headers,
  );

  // AIDEV-NOTE: The event can be deleted from the dashboard while its handlers
  // run, so only log a failure to update it.
  try {
    const updatedEvent = updateRequestEvent({
      id: event.id,
      status,
      response_status: sent.status,
      response_status_message: sent.statusMessage,
      response_headers: sent.headers,
      response_body: decoded.length > 0 ? fromBufferLike(decoded) : null,
      response_body_encoded: fromBufferLike(encoded),
      response_timestamp: now(),
    });
    appEvents.emit("request:updated", updatedEvent);
  } catch (error) {
    console.error("Failed to record response:", error);
  }
}

/**
 * Answers 500 after a failure, resolving with what was sent. `responder` ignores
 * this if a response has already been sent.
 */
async function sendErrorResponse(responder: Responder): Promise<SentResponse> {
  try {
    return await responder.send({
      kind: "http",
      status: 500,
      headers: [],
      body: null,
    });
  } catch (error) {
    console.error("Error sending the error response:", error);
    return EMPTY_SENT;
  }
}

/**
 * What transports call: normalizes and processes a request without ever
 * rejecting, since nothing above them would handle it.
 */
export async function processRequestSafely(
  normalize: () => NormalizedRequest,
  responder: Responder,
): Promise<void> {
  try {
    await processRequest(normalize(), responder);
  } catch (error) {
    console.error("Error processing request:", error);
    await sendErrorResponse(responder);
  }
}

function toResponseOutcome(
  error: Error | null,
  response: Partial<RequestEvent>,
): ResponseOutcome {
  if (error && isAbortSocketError(error)) {
    return { kind: "abort" };
  }

  // AIDEV-NOTE: If a handler sets `resp.socket`, raw data bypasses normal HTTP
  // response handling entirely; the transport adapter writes it directly to
  // the socket (or, on HTTP/2 where that's impossible, resets the stream).
  const rawData = (response as RawSocketResponse)?._socketRawData;
  if (rawData) {
    return { kind: "raw", data: rawData };
  }

  const status =
    typeof response?.response_status === "number"
      ? response.response_status
      : 200;

  return {
    kind: "http",
    status,
    headers: response?.response_headers ?? [],
    body:
      response?.response_body === null || response?.response_body === undefined
        ? null
        : Buffer.from(response.response_body, "base64"),
  };
}
