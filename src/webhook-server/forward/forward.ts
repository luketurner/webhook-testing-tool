import "@/server-only";
import type { RequestEvent } from "@/request-events/schema";
import {
  createRequestEvent,
  requestEventExists,
  updateRequestEvent,
} from "@/request-events/model";
import { appEvents } from "@/db/events";
import { fromBufferLike, parseBase64, type Base64 } from "@/util/base64";
import { now } from "@/util/datetime";
import type { KVList } from "@/util/kv-list";
import { randomUUID } from "@/util/uuid";
import { toLoggedBody } from "@/util/decode-body";
import type { HandlerRequest } from "../schema";
import {
  parseBaseUrl,
  parseForwardOptions,
  parseForwardRequest,
} from "./arguments";
import {
  buildForwardedRequestHeaders,
  filterForwardedResponseHeaders,
} from "./headers";
import {
  sendBufferedRequest,
  type BufferedRequest,
  type BufferedResponse,
} from "./send-buffered-request";
import { buildTargetUrl } from "./target-url";

/** Shaped so a handler can `Object.assign(resp, forwardResponse)`. */
export interface ForwardResponse {
  status: number;
  statusMessage: string | null;
  headers: KVList<string>;
  body_raw: Base64;
}

export type Forward = (
  baseUrl: unknown,
  request?: unknown,
  options?: unknown,
) => Promise<ForwardResponse>;

/**
 * Creates the `forward()` function for one handler execution.
 *
 * `handlerRequest` is the `req` the handler sees. Its `url` has lost the
 * handler's mount prefix if the handler matches all methods, whereas
 * `event.request_url` is always the full path.
 */
export function createForward(
  event: RequestEvent,
  handlerRequest: HandlerRequest,
): Forward {
  const forward = async (
    baseUrlArg: unknown,
    requestArg: unknown,
    optionsArg: unknown,
  ): Promise<ForwardResponse> => {
    const baseUrl = parseBaseUrl(baseUrlArg);
    const request = parseForwardRequest(requestArg);
    const options = parseForwardOptions(optionsArg);

    const path =
      request.url === handlerRequest.url && !options.stripPrefix
        ? event.request_url
        : request.url;
    const url = buildTargetUrl(baseUrl, path, request.query);

    const response = await sendRecordedRequest(event, {
      url,
      method: request.method,
      headers: buildForwardedRequestHeaders(event, request, url, options),
      body: request.body ? Buffer.from(request.body, "base64") : null,
      timeout: options.timeout,
      insecure: options.insecure,
    });

    return {
      status: response.status,
      statusMessage: response.statusMessage,
      headers: filterForwardedResponseHeaders(
        response.headers,
        // Only a HEAD answered with a HEAD keeps the server's Content-Length.
        request.method === "HEAD" && event.request_method === "HEAD",
      ),
      body_raw: parseBase64(response.body.toString("base64")),
    };
  };

  return (baseUrl, request = handlerRequest, options = {}) => {
    const promise = forward(baseUrl, request, options);
    // AIDEV-NOTE: An unhandled rejection would take down the whole server, and
    // forgetting to `await` is an easy mistake to make in handler code. The
    // handler still sees the rejection if it does await.
    promise.catch(() => {});
    return promise;
  };
}

/** Sends the request, recording it as an outbound event linked to `parent`. */
async function sendRecordedRequest(
  parent: RequestEvent,
  request: BufferedRequest,
): Promise<BufferedResponse> {
  const created = createRequestEvent({
    id: randomUUID(),
    type: "outbound",
    status: "running",
    // The parent can already have been deleted from the dashboard.
    parent_request_id: requestEventExists(parent.id) ? parent.id : null,
    request_method: request.method,
    // Query parameters are stored separately, as for other outbound events.
    request_url: request.url.origin + request.url.pathname,
    request_query_params: [...request.url.searchParams],
    request_headers: request.headers,
    ...loggedRequestBody(request),
    request_timestamp: now(),
  });
  appEvents.emit("request:created", created);

  // AIDEV-NOTE: The event can be deleted from the dashboard while the request
  // is in flight. That must not fail the handler, so only log it.
  const recordOutcome = (outcome: Partial<RequestEvent>) => {
    try {
      const updated = updateRequestEvent({
        ...outcome,
        id: created.id,
        response_timestamp: now(),
      });
      appEvents.emit("request:updated", updated);
    } catch (error) {
      console.error("Failed to record forwarded request:", error);
    }
  };

  let response: BufferedResponse;
  try {
    response = await sendBufferedRequest(request);
  } catch (error) {
    recordOutcome({ status: "error" });
    throw error;
  }
  // AIDEV-NOTE: Only the log gets the decoded body. The handler still gets the
  // bytes as sent.
  const { decoded, encoded } = toLoggedBody(response.body, response.headers);
  recordOutcome({
    status: "complete",
    response_status: response.status,
    response_status_message: response.statusMessage,
    response_headers: response.headers,
    response_body: decoded.length > 0 ? fromBufferLike(decoded) : null,
    response_body_encoded: fromBufferLike(encoded),
  });
  return response;
}

function loggedRequestBody({
  body,
  headers,
}: BufferedRequest): Pick<
  RequestEvent,
  "request_body" | "request_body_encoded"
> {
  if (!body) return { request_body: null, request_body_encoded: null };
  const { decoded, encoded } = toLoggedBody(body, headers);
  return {
    request_body: fromBufferLike(decoded),
    request_body_encoded: fromBufferLike(encoded),
  };
}
