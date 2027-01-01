import "@/server-only";
import type { RequestEvent } from "@/request-events/schema";
import { createRequestEvent, updateRequestEvent } from "@/request-events/model";
import { appEvents } from "@/db/events";
import { requestSchema, type HandlerRequest } from "./schema";
import { sendWebhookRequest } from "./send-request";
import { randomUUID } from "@/util/uuid";
import { now } from "@/util/datetime";
import { fromBufferLike, parseBase64 } from "@/util/base64";
import type { KVList } from "@/util/kv-list";
import {
  decodeContentEncoding,
  MAX_DECOMPRESSED_SIZE,
  toLoggedBody,
  type LoggedBody,
} from "@/util/decode-body";

// Callers can get a much larger body than the log keeps, but not an unlimited
// one, because the server they sent to controls how far it expands.
const MAX_CALLER_DECOMPRESSED_SIZE = 100 * 1024 * 1024;

// Sends an external request and records it as an "outbound" RequestEvent,
// mirroring the create->update lifecycle that processRequest uses for inbound
// requests. Only external requests go through here; internal sends loop back
// through the local webhook server and are captured as "inbound".
export async function captureOutboundRequest(request: HandlerRequest): Promise<{
  event: RequestEvent;
  response: Response | null;
  body: string | null;
}> {
  // Validate before persisting so an invalid request (e.g. external:true with a
  // path from the MCP tool, whose flat inputSchema has no cross-field refine)
  // fails fast rather than creating a bogus "error" event.
  const req = requestSchema.parse(request) as HandlerRequest;

  const event: RequestEvent = {
    id: randomUUID(),
    type: "outbound",
    status: "running",
    request_method: req.method,
    request_url: req.url,
    request_query_params: req.query,
    request_headers: req.headers,
    ...loggedRequestBody(req),
    request_timestamp: now(),
  };
  const created = createRequestEvent(event);
  appEvents.emit("request:created", created);

  let response: Response;
  let decoded: Buffer;
  let encoded: Buffer | null;
  let callerBody: Buffer;
  try {
    // Undecoded, so the log can keep the body as sent as well.
    response = await sendWebhookRequest(req, undefined, { decompress: false });
    const responseHeaders = [...response.headers.entries()];
    const sent = Buffer.from(await response.arrayBuffer());
    ({ decoded, encoded, callerBody } = decodeResponseBody(
      sent,
      responseHeaders,
    ));
  } catch {
    const updated = updateRequestEvent({
      id: event.id,
      status: "error",
      response_timestamp: now(),
    });
    appEvents.emit("request:updated", updated);
    return { event: updated, response: null, body: null };
  }

  const updated = updateRequestEvent({
    id: event.id,
    status: "complete",
    response_status: response.status,
    response_status_message: response.statusText || null,
    response_headers: [...response.headers.entries()],
    response_body: parseBase64(decoded.toString("base64")),
    response_body_encoded: fromBufferLike(encoded),
    response_timestamp: now(),
  });
  appEvents.emit("request:updated", updated);
  return { event: updated, response, body: callerBody.toString("base64") };
}

/**
 * Undoes the response's Content-Encoding once, for both the caller and the log.
 * The caller gets it decoded, as fetch() would have, up to
 * MAX_CALLER_DECOMPRESSED_SIZE. The log follows toLoggedBody's rule, with its
 * smaller cap. Both get the body as sent if decoding fails.
 */
function decodeResponseBody(
  sent: Buffer,
  headers: KVList<string>,
): LoggedBody & { callerBody: Buffer } {
  const result = decodeContentEncoding(
    sent,
    headers,
    MAX_CALLER_DECOMPRESSED_SIZE,
  );
  if (result.kind !== "decoded") {
    return { decoded: sent, encoded: null, callerBody: sent };
  }
  const logged =
    result.body.length <= MAX_DECOMPRESSED_SIZE
      ? { decoded: result.body, encoded: sent }
      : { decoded: sent, encoded: null };
  return { ...logged, callerBody: result.body };
}

function loggedRequestBody(
  req: HandlerRequest,
): Pick<RequestEvent, "request_body" | "request_body_encoded"> {
  if (!req.body) return { request_body: null, request_body_encoded: null };
  const { decoded, encoded } = toLoggedBody(
    Buffer.from(req.body, "base64"),
    req.headers,
  );
  return {
    request_body: parseBase64(decoded.toString("base64")),
    request_body_encoded: fromBufferLike(encoded),
  };
}
