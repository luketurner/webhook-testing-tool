import { kvListSchema, type KVList } from "@/util/kv-list";
import { base64Schema, fromBufferLike } from "@/util/base64";
import { timestampSchema } from "@/util/datetime";
import { uuidSchema } from "@/util/uuid";
import { z } from "zod/v4";
import { httpMethodTokenSchema } from "@/util/http";
import { fromJSONString } from "@/util/json";
import type { EntityId } from "@/types/common";
import { BASE_STATUSES, type BaseStatus } from "@/types/status";
import { http2InfoSchema, type Http2Info } from "./http2-info";
import { tlsInfoSchema, type TLSInfo } from "./tls-info";

export const REQUEST_EVENT_TYPES = ["inbound", "outbound"] as const;
export const REQUEST_EVENT_STATUSES = BASE_STATUSES;

export const requestEventSchema = z.object({
  id: uuidSchema,
  type: z.enum(REQUEST_EVENT_TYPES),
  status: z.enum(REQUEST_EVENT_STATUSES),
  shared_id: z.string().nullish(),
  // Inbound requests can use any method; WTT only sends HTTP_METHODS.
  request_method: httpMethodTokenSchema,
  request_url: z.string().min(1),
  request_headers: z.preprocess(fromJSONString, kvListSchema(z.string())),
  request_query_params: z.preprocess(fromJSONString, kvListSchema(z.string())),
  request_body: z.preprocess(fromBufferLike, base64Schema).nullish(),
  // The body as sent, only when it had a Content-Encoding that was undone to
  // get request_body.
  request_body_encoded: z.preprocess(fromBufferLike, base64Schema).nullish(),
  request_timestamp: timestampSchema,
  // HTTP/1.1 can send any three digits, from a handler or a forwarded server.
  response_status: z.number().min(100).max(999).nullish(),
  response_status_message: z.string().min(1).nullish(),
  response_headers: z
    .preprocess(fromJSONString, kvListSchema(z.string()))
    .nullish(),
  response_body: z.preprocess(fromBufferLike, base64Schema).nullish(),
  // As request_body_encoded, for response_body.
  response_body_encoded: z.preprocess(fromBufferLike, base64Schema).nullish(),
  response_timestamp: timestampSchema.nullish(),
  tls_info: z.preprocess(fromJSONString, tlsInfoSchema.nullish()).nullish(),
  http_version: z.string().nullish(),
  http2_info: z.preprocess(fromJSONString, http2InfoSchema.nullish()).nullish(),
  archived_timestamp: timestampSchema.nullish(),
  // The inbound request whose handler sent this one with forward().
  parent_request_id: uuidSchema.nullish(),
});

/** What anyone with a share link can see. */
export const sharedRequestEventSchema = requestEventSchema.omit({
  parent_request_id: true,
});

export const requestEventMetaSchema = requestEventSchema.omit({
  request_headers: true,
  request_query_params: true,
  request_body: true,
  request_body_encoded: true,
  response_headers: true,
  response_body: true,
  response_body_encoded: true,
  tls_info: true,
  http2_info: true,
});

export interface RequestEvent extends z.infer<typeof requestEventSchema> {
  request_headers: KVList<string>;
  request_query_params: KVList<string>;
  response_headers?: KVList<string> | undefined | null;
  http2_info?: Http2Info | undefined | null;
}

export type SharedRequestEvent = Omit<RequestEvent, "parent_request_id">;
export type RequestEventMeta = z.infer<typeof requestEventMetaSchema>;
export type RequestId = EntityId<RequestEvent>;
export type RequestEventType = (typeof REQUEST_EVENT_TYPES)[number];
export type RequestEventStatus = BaseStatus;
export { tlsInfoSchema, type TLSInfo };
