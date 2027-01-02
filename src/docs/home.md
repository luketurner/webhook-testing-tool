# Welcome to Webhook Testing Tool

Webhook Testing Tool (WTT) is an open-source tool for testing and debugging HTTP webhooks, TCP connections, emails, and more. It answers any request you send it, records the request and the response in full, and lets you write TypeScript to control what it replies.

Source code and installation instructions live [on GitHub](https://github.com/luketurner/webhook-testing-tool).

## Receiving traffic

- [Webhook server](./webhook-server.md) — the HTTP listeners, what gets recorded, and how to keep proxy headers out of your logs.
- [TLS](./tls.md) — self-signed certificates, your own certificates, and Let's Encrypt.
- [HTTP/2](./http2.md) — serving `h2` and inspecting pseudo-headers, streams, and SETTINGS.
- [TCP connections](./tcp-connections.md) — the raw TCP server, for protocols that are not HTTP.
- [Emails](./emails.md) — receive email over SMTP, and inspect it rendered or raw.

## Working with requests

- [Sending requests](./sending-requests.md) — send a test request, or replay one you captured.
- [Inspecting requests](./inspecting-requests.md) — payload encodings, multipart parts, JWTs, HMAC signatures, and sharing.

## Writing responses

- [Handlers](./handlers.md) — respond to HTTP requests with TypeScript.
- [TCP handlers](./tcp-handlers.md) — respond to TCP data with TypeScript.
- [Files](./files.md) — store files that handlers save and serve, and manage them in the dashboard.
- [MCP server](./mcp.md) — connect an AI agent to inspect requests and write handlers.

## Reference

- [Configuration](./configuration.md) — every environment variable.
- [Admin CLI](./cli.md) — reset the login, export the database.

## The dashboard

The tabs across the top of the dashboard (Requests, Handlers, TCP Connections, TCP Handler, Emails, Files) are links, so you can middle-click one, or Ctrl/Cmd-click it, to open that section in a new tab. Opening Requests, TCP Connections or Emails shows its newest item, and opening Handlers shows the first handler in execution order. If the section is empty, the page says so, with a button to create a request or handler where you can.

## Features

- **Responds to HTTP requests.** Answers `200 OK` to anything, on cleartext HTTP, HTTPS, and HTTP/2.
- **TypeScript response handlers.** Write custom response logic in an embedded editor with Intellisense. Handlers chain like middleware, share state within a request, and share persistent state across requests.
- **Protocol breakers.** Write non-HTTP bytes to the socket, or abort the connection, to see how your client copes.
- **Stores everything.** Requests, responses, and handler execution state all land in SQLite and are viewable in the dashboard.
- **TLS termination.** Self-signed, bring-your-own, or Let's Encrypt.
- **HTTP/2 inspection.** Pseudo-headers, stream identifiers, frame flags, and negotiated SETTINGS.
- **Prettify payloads.** Format and syntax-highlight JSON, XML, and HTML, or read the exact bytes you received.
- **Multiple encodings.** View payloads as UTF-8, ASCII, Latin-1, base64, hex, or binary.
- **Downloading.** Save a payload with the file extension its `Content-Type` implies.
- **Multipart payloads.** Inspect each part separately, or the whole raw body.
- **Timestamp inspector.** Read any timestamp in several formats and any timezone.
- **Authorization inspector.** Parse Basic, Digest, Bearer, JWT, and HMAC credentials.
- **JWTs.** Decode and verify tokens against a JWKS or a JKU, in the dashboard or inside a handler.
- **Dark mode.** The dashboard follows your browser's light or dark setting. The color scheme button at the right of the header switches between Light, Dark, and System, and remembers your choice in this browser.
- **HMAC.** Verify webhook signatures from GitHub, Gitea, GitLab, and others against the bytes actually received.
- **Copy as…** Re-express a captured request as cURL, `fetch`, or raw HTTP.
- **Sharing.** Publish a request at an unauthenticated URL.
- **TCP connections.** Accept raw TCP on a separate port and inspect everything sent and received.
- **Files.** Handlers share a small file system stored in the database: save uploads, serve images or a static site, and manage the files in the dashboard.
- **Emails.** Receive email over SMTP and view it rendered, with remote content blocked, or raw.
- **MCP server.** Point an AI agent at your instance to automate testing workflows.
