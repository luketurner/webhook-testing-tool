# HTTP/2

`wtt` can serve HTTP/2 and record the protocol detail that HTTP/1.1 hides: pseudo-headers, stream identifiers, frame flags, and the SETTINGS both peers negotiated.

## Enabling it

```bash
export WTT_WEBHOOK_H2_ENABLED=true
```

That is the whole configuration. HTTP/2 is served on the HTTPS port, `WTT_WEBHOOK_SSL_PORT` (default `3443`), alongside HTTP/1.1. `wtt` generates a self-signed certificate if you have not supplied one.

Enabling HTTP/2 also starts the HTTPS listener, so `WTT_WEBHOOK_SSL_ENABLED` is not required. With HTTP/2 off, the HTTPS port serves HTTP/1.1 only.

### One port, both protocols

The HTTPS port advertises both `h2` and `http/1.1` via ALPN, and each connection uses whichever protocol the client picks. Clients that prefer HTTP/2 when offered, such as curl and browsers, will use it; clients that ask for HTTP/1.1, or offer no ALPN at all, get HTTP/1.1. That is why HTTP/2 is opt-in: turning it on changes the protocol many clients use on the HTTPS port. See [Webhook server](./webhook-server.md).

`wtt` speaks `h2` over TLS only. Cleartext HTTP/2, whether by prior knowledge or by `Upgrade: h2c`, is not supported.

## Trying it

```bash
curl -sk --http2 -X POST https://localhost:3443/h2-demo \
  -H 'content-type: application/json' \
  -d '{"hello":"h2"}' \
  -w '\n[HTTP/%{http_version}]\n'
```

`-k` skips verification of the self-signed certificate and `--http2` asks for HTTP/2. The trailing output should read `[HTTP/2]`. Run the same command with `--http1.1` instead and the same port answers over HTTP/1.1.

In the dashboard the request carries an `HTTP/2` tag in the list and shows `HTTP/2.0` as its protocol on the detail page.

## What gets recorded

An HTTP/2 request captures everything an HTTP/1.1 request does, plus an **HTTP/2** section. Like any request on the HTTPS port, it also has a **TLS** section; see [TLS](./tls.md).

**Connection and stream**

- `alpn_protocol` — the protocol ALPN settled on, `h2`.
- `stream_id` — the stream this request arrived on.
- `weight` — the stream's priority weight.
- `headers_frame_flags` — whether the HEADERS frame carried `END_STREAM` and `END_HEADERS`.

**Pseudo-headers**

`:method`, `:path`, `:scheme`, and `:authority` are recorded separately from ordinary headers and shown in their own table. They do not appear in the Headers table, and handlers do not see them among `req.headers`.

**SETTINGS**

`local_settings` and `remote_settings` are shown side by side, covering `headerTableSize`, `enablePush`, `initialWindowSize`, `maxConcurrentStreams`, `maxFrameSize`, `maxHeaderListSize`, and `enableConnectProtocol`.

Individual DATA, WINDOW_UPDATE, PRIORITY, PING, and GOAWAY frames are **not** recorded. Stream priority appears only as the single `weight` value.

## How handlers behave

[Handlers](./handlers.md) run unchanged. The same `req`, `resp`, `ctx`, `locals`, and `shared` objects are available, matching works the same way, and a handler need not know which listener served it.

Four differences show up on HTTP/2:

- **`resp.socket` does nothing.** Raw socket writes would corrupt HTTP/2's binary framing, so a handler that sets `resp.socket` resets the stream with an internal error instead. Protocol breakers only work over HTTP/1.1. Because HTTP/2 shares the HTTPS port, clients that offer h2 (curl's default over https, browsers) negotiate h2 there, so force HTTP/1.1 when testing raw socket responses, e.g. `curl --http1.1`.
- **Aborting closes the stream, not the connection.** Throwing `AbortSocketError` cancels the stream. The request is still recorded, with no response.
- **Connection-specific response headers are stripped.** HTTP/2 forbids `connection`, `keep-alive`, `transfer-encoding`, `upgrade`, and `proxy-connection`. If a handler sets one, `wtt` removes it before responding.
- **Response header names arrive lowercased,** and there is no status reason phrase to set.

Compressed request bodies are decoded before handlers run, as on HTTP/1.1, so `req.body` is the decoded body on both protocols. (Earlier versions passed HTTP/2 bodies to handlers still compressed.)
