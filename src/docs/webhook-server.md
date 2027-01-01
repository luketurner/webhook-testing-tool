# Webhook Server

The webhook server accepts any HTTP request on any path, records it, and replies. Configure nothing and it answers `200 OK` with an empty body. Write a [handler](./handlers.md) and it answers however you like.

## Listeners

`wtt` can run two HTTP listeners at once. Both share the same handlers and record into the same request log.

| Protocol | Default port | Enabled by |
| --- | --- | --- |
| HTTP/1.1, cleartext | `3000` | always listening |
| HTTP/1.1 over TLS, plus HTTP/2 when enabled | `3443` | `WTT_WEBHOOK_SSL_ENABLED` or `WTT_WEBHOOK_H2_ENABLED` |

The cleartext listener cannot be turned off. The TLS listener needs a certificate, which `wtt` will generate for you; see [TLS](./tls.md). With `WTT_WEBHOOK_H2_ENABLED`, the HTTPS port serves both HTTP/1.1 and HTTP/2 and ALPN picks the protocol per connection; see [HTTP/2](./http2.md).

Behind a reverse proxy, set the `WTT_PUBLIC_*` variables so the dashboard shows the URLs your clients actually use. See [Configuration](./configuration.md).

## What gets recorded

Every request becomes a **request event**, stored in SQLite and streamed to the dashboard as it happens.

| Field | Contents |
| --- | --- |
| `request_method`, `request_url` | The method and path. Repeated slashes are kept, including at the start (`//a/b`). |
| `request_query_params` | Query string, parsed into name/value pairs. |
| `request_headers` | Request headers, minus any you excluded. |
| `request_body` | The body, stored base64-encoded. A body sent with a `Content-Encoding` (`gzip`, `deflate`, `br`, `zstd`) is stored decoded. |
| `request_body_encoded` | The body as sent, base64-encoded, only when `request_body` is it decoded. Otherwise null. |
| `request_timestamp` | When the request arrived. |
| `response_status`, `response_status_message` | What was sent back. HTTP/2 carries no reason phrase, so the message is always empty there. |
| `response_headers`, `response_body` | What was actually transmitted, not merely what a handler asked for. Express adds `content-length` and `etag` on its own, and those appear here. A compressed body, such as one passed on from `forward()`, is stored decoded. |
| `response_body_encoded` | The response body as sent, only when `response_body` is it decoded. The client always gets the bytes as sent. |
| `response_timestamp` | When the response was sent. |
| `http_version` | `1.1` or `2.0`. |
| `tls_info` | Negotiated TLS version and cipher, session reuse, SNI server name, ALPN protocol, and the server certificate the connection used. Populated for every request on the HTTPS port, HTTP/1.1 or HTTP/2; see [TLS](./tls.md). |
| `http2_info` | Pseudo-headers, stream, and SETTINGS frames. See [HTTP/2](./http2.md). |
| `parent_request_id` | For a request that a handler sent with `forward()`, the ID of the request it was handling. |
| `status` | `running` while handlers execute, then `complete` or `error`. A received request is `error` when the response couldn't be built or sent; the response fields then show what was sent instead, normally an empty 500. |

`wtt` records whatever method the client sends, not only `GET`, `POST`, `PUT`, `DELETE`, `OPTIONS`, `HEAD` and `PATCH`: WebDAV methods such as `PROPFIND`, `PURGE`, or a custom one. Over HTTP/1.1 the method has to be one that Node's HTTP parser knows (`PROPFIND`, `MKCOL`, `REPORT`, `PURGE`, `M-SEARCH`, and so on); Node answers anything else with `400 Bad Request` before `wtt` sees it, so it isn't recorded. Over HTTP/2 any valid method token is recorded, up to 32 characters. Only `*` handlers run for methods outside that list; see [Handlers](./handlers.md#method-matching).

Bodies are stored as raw bytes and handed to the dashboard base64-encoded, so binary payloads survive intact. [Inspecting requests](./inspecting-requests.md) covers how to read them back.

## Excluding headers

A reverse proxy or cloud load balancer will attach headers of its own, and they add noise to every capture. List them in `WTT_EXCLUDE_HEADERS` and `wtt` drops them before recording:

```bash
export WTT_EXCLUDE_HEADERS=x-forwarded-for,x-request-id,fly-client-ip
```

Excluded headers never reach handlers either.

## Responses

With no matching handler, `wtt` returns `200 OK` and an empty body.

Handlers change that. They match on method and path, chain like Express middleware, and can set any status, headers, and body, or [forward the request](./handlers.md) to another server. A handler can also break the protocol on purpose — write raw bytes to the socket, or abort the connection outright — to test how your client copes. See [Handlers](./handlers.md).

## Trying it

```bash
curl http://localhost:3000/hello

# with a body, to see payload inspection do something
curl -X POST http://localhost:3000/hello \
  -H 'content-type: application/json' \
  -d '{"greeting":"hi"}'
```

Both requests appear in the dashboard immediately. You can also send requests without leaving the dashboard; see [Sending requests](./sending-requests.md).
