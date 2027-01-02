# Changelog

## 2.17.0 (2027-01-02)

- Added a file system that HTTP and TCP handlers can use to store, read and serve files, and `parseMultipart()` for HTTP handlers to read uploaded files. See [files.md](./src/docs/files.md) for details. ([#79](https://github.com/luketurner/webhook-testing-tool/pull/79), [`5ea3722`](https://github.com/luketurner/webhook-testing-tool/commit/5ea37229e096ea8a0d7c97ea9ea6d58876052cbe), [`5616725`](https://github.com/luketurner/webhook-testing-tool/commit/5616725eec3938e9b67e47071da26324da7f1a47), [`2a7973b`](https://github.com/luketurner/webhook-testing-tool/commit/2a7973b3800aa439f593af32de6019b840fceed9))
- Added a Files section to the dashboard, where you can browse, preview, edit, upload, move and delete files. ([#79](https://github.com/luketurner/webhook-testing-tool/pull/79), [`ae8bdf1`](https://github.com/luketurner/webhook-testing-tool/commit/ae8bdf1d4698a715bcc2d3945bda42b15cad12a9), [`a2a34e0`](https://github.com/luketurner/webhook-testing-tool/commit/a2a34e06c016b6b105d9b457b769f4c44d6fe511), [`c1755b8`](https://github.com/luketurner/webhook-testing-tool/commit/c1755b84a41d883c88de63254f3000e1e0662593), [`64abd12`](https://github.com/luketurner/webhook-testing-tool/commit/64abd12a763ea04178e844ac253eecc104b1a97b))
- Added MCP tools to list, read, write, move and delete files. ([#79](https://github.com/luketurner/webhook-testing-tool/pull/79), [`3e61abb`](https://github.com/luketurner/webhook-testing-tool/commit/3e61abb2ce80e5954d4e71ec83b02930f625af8f))
- Added the `WTT_MAX_FILE_SIZE` setting for the largest file you can store, which is 1 MB by default. ([#79](https://github.com/luketurner/webhook-testing-tool/pull/79), [`c4994a3`](https://github.com/luketurner/webhook-testing-tool/commit/c4994a3d6c1005a5915fa6b491488af3eb6028e9))
- Added the `WTT_MAX_BODY_SIZE` setting for the largest request body the webhook server accepts, and raised the default limit from 100 KB to 1 MB. ([#79](https://github.com/luketurner/webhook-testing-tool/pull/79), [`c4994a3`](https://github.com/luketurner/webhook-testing-tool/commit/c4994a3d6c1005a5915fa6b491488af3eb6028e9))
- The dashboard now shows compressed request and response bodies decoded, with an "As sent" view for the original bytes, and the copy dialogs can copy either version. ([#66](https://github.com/luketurner/webhook-testing-tool/pull/66), [`3e2e73b`](https://github.com/luketurner/webhook-testing-tool/commit/3e2e73b69b3ecb70de9e10491abdb16cf8cab7ff), [`d76500a`](https://github.com/luketurner/webhook-testing-tool/commit/d76500af13209888d475c43f72806809ef33709e))
- The webhook server now accepts request bodies compressed with `br` or `zstd`, and HTTP/2 handlers now get the decoded request body, the same as HTTP/1.1 handlers. ([#66](https://github.com/luketurner/webhook-testing-tool/pull/66), [`3e2e73b`](https://github.com/luketurner/webhook-testing-tool/commit/3e2e73b69b3ecb70de9e10491abdb16cf8cab7ff))
- Fixed compressed responses from `forward()` and outbound requests being recorded still compressed. ([#66](https://github.com/luketurner/webhook-testing-tool/pull/66), [`3e2e73b`](https://github.com/luketurner/webhook-testing-tool/commit/3e2e73b69b3ecb70de9e10491abdb16cf8cab7ff), [`d3f1602`](https://github.com/luketurner/webhook-testing-tool/commit/d3f1602d2847aab9bc3e8d7bad6e5a17a13167a1), [`fd023d0`](https://github.com/luketurner/webhook-testing-tool/commit/fd023d08b83c86cb42ab33476556b69a3d38a0a4))
- The header tabs are now links, so you can open a section in a new tab, and each section opens its first item or shows a message when it is empty. ([#81](https://github.com/luketurner/webhook-testing-tool/pull/81), [`8cf1f6e`](https://github.com/luketurner/webhook-testing-tool/commit/8cf1f6eba44d55881fa99fda5133ed93b12056c2))
- Fixed the handler editors marking top-level `await` as an error. ([#77](https://github.com/luketurner/webhook-testing-tool/pull/77), [`7dc4e92`](https://github.com/luketurner/webhook-testing-tool/commit/7dc4e92cef6c72e101c888390385fc4a2d3a30f6))
- Fixed autocomplete and hover tooltips in the code editors being cut off at the top of the editor. ([#76](https://github.com/luketurner/webhook-testing-tool/pull/76), [`8563df2`](https://github.com/luketurner/webhook-testing-tool/commit/8563df2ca6cb1f8ea442d03ab2877b1185ccdf48))

---

## 2.16.0 (2027-01-01)

- Added `forward()` to HTTP handlers, which sends the request to another server and returns its response, so a handler can act as a reverse proxy. See [handlers.md](./src/docs/handlers.md) for details. ([#41](https://github.com/luketurner/webhook-testing-tool/pull/41), [`8715686`](https://github.com/luketurner/webhook-testing-tool/commit/87156863718ddbc13b7f24f21f1369e7946245bf))
- Each request sent by `forward()` shows up as an outbound request, with links between it and the original request in the dashboard. ([#41](https://github.com/luketurner/webhook-testing-tool/pull/41), [`8715686`](https://github.com/luketurner/webhook-testing-tool/commit/87156863718ddbc13b7f24f21f1369e7946245bf))
- HTTP handlers can now send a header more than once, such as several `Set-Cookie` headers, over HTTP/1.1 and HTTP/2. ([#41](https://github.com/luketurner/webhook-testing-tool/pull/41), [`8715686`](https://github.com/luketurner/webhook-testing-tool/commit/87156863718ddbc13b7f24f21f1369e7946245bf))
- Fixed request paths that start with `//` losing their first segment when they were recorded and matched to handlers. ([#41](https://github.com/luketurner/webhook-testing-tool/pull/41), [`8715686`](https://github.com/luketurner/webhook-testing-tool/commit/87156863718ddbc13b7f24f21f1369e7946245bf))
- Fixed HTTP/2 responses failing when a handler set a `Date` header. ([#41](https://github.com/luketurner/webhook-testing-tool/pull/41), [`8715686`](https://github.com/luketurner/webhook-testing-tool/commit/87156863718ddbc13b7f24f21f1369e7946245bf))
- Fixed `HEAD` responses sending `Content-Length: 0` instead of the value the handler set. ([#41](https://github.com/luketurner/webhook-testing-tool/pull/41), [`8715686`](https://github.com/luketurner/webhook-testing-tool/commit/87156863718ddbc13b7f24f21f1369e7946245bf))
- Fixed requests with methods such as `PROPFIND` or `PURGE` breaking the request list and the MCP `list-http-requests` tool, and WTT now records requests with any valid HTTP method. ([#70](https://github.com/luketurner/webhook-testing-tool/pull/70), [`f94b5bd`](https://github.com/luketurner/webhook-testing-tool/commit/f94b5bd25f442b33c961aec88313b4070233e155))
- Only handlers with the `*` method run for requests with these other methods, and the dashboard does not let you resend them. ([#70](https://github.com/luketurner/webhook-testing-tool/pull/70), [`f94b5bd`](https://github.com/luketurner/webhook-testing-tool/commit/f94b5bd25f442b33c961aec88313b4070233e155))

---

## 2.15.0 (2026-12-30)

- The dashboard has a new look, with the sections as tabs in the header, a resizable list pane beside each page, and the manual in a side panel. ([#48](https://github.com/luketurner/webhook-testing-tool/pull/48), [`fc1f683`](https://github.com/luketurner/webhook-testing-tool/commit/fc1f6838d90f45de57c4762f56728de457fa0857))
- Added dark mode, which follows your browser setting by default and can be changed with the color scheme menu in the header. ([#57](https://github.com/luketurner/webhook-testing-tool/pull/57), [`cb3074a`](https://github.com/luketurner/webhook-testing-tool/commit/cb3074ab3682ac667ac0f0cb522d7887441759f5))
- Fixed the "Archive request" menu item failing on the request page, and added "Unarchive request" for archived requests. ([#58](https://github.com/luketurner/webhook-testing-tool/pull/58), [`60ab7ea`](https://github.com/luketurner/webhook-testing-tool/commit/60ab7ea5092384c51492323eab8034f08e291c7a))
- Added an Archive and Unarchive button to the TCP connection page. ([#58](https://github.com/luketurner/webhook-testing-tool/pull/58), [`60ab7ea`](https://github.com/luketurner/webhook-testing-tool/commit/60ab7ea5092384c51492323eab8034f08e291c7a))
- Archiving a request or TCP connection that does not exist through the API now returns a 404 error instead of a 500 error. ([#58](https://github.com/luketurner/webhook-testing-tool/pull/58), [`60ab7ea`](https://github.com/luketurner/webhook-testing-tool/commit/60ab7ea5092384c51492323eab8034f08e291c7a))
- Fixed links to TCP handlers from TCP handler executions going to a page that did not exist. ([#48](https://github.com/luketurner/webhook-testing-tool/pull/48), [`fc1f683`](https://github.com/luketurner/webhook-testing-tool/commit/fc1f6838d90f45de57c4762f56728de457fa0857))

---

## 2.14.1 (2026-12-28)

- Fixed TCP handlers that throw an error stopping the whole server. The client now gets `error\n`, the error and console output are recorded on the execution, and the connection stays open. See [tcp-handlers.md](./src/docs/tcp-handlers.md) for details. ([#44](https://github.com/luketurner/webhook-testing-tool/pull/44), [`4e32b57`](https://github.com/luketurner/webhook-testing-tool/commit/4e32b572ee66b95c7fccd5e6373cce056574dfa1))
- Fixed anything a TCP handler does after an `await` not being recorded. WTT now waits for the handler to finish before saving its status, console output, sent data, and changes to `shared`. If more data arrives on the same connection in the meantime, it waits its turn, so replies always go out in order. ([#44](https://github.com/luketurner/webhook-testing-tool/pull/44), [`4e32b57`](https://github.com/luketurner/webhook-testing-tool/commit/4e32b572ee66b95c7fccd5e6373cce056574dfa1))
- Fixed TCP clients that finish sending and then wait for a reply (like `nc -N`) being disconnected before a slow handler could answer. ([#44](https://github.com/luketurner/webhook-testing-tool/pull/44), [`4e32b57`](https://github.com/luketurner/webhook-testing-tool/commit/4e32b572ee66b95c7fccd5e6373cce056574dfa1))
- Fixed handlers that run at the same time overwriting each other's changes to `shared`. All running HTTP and TCP handlers now use the same live object. Values that can't be stored as JSON are skipped with a warning in the handler's console output. ([#44](https://github.com/luketurner/webhook-testing-tool/pull/44), [`4e32b57`](https://github.com/luketurner/webhook-testing-tool/commit/4e32b572ee66b95c7fccd5e6373cce056574dfa1))
- Fixed HTTP handlers stopping the server when they set an invalid value on `resp` (the client now gets a 500 response), and HTTP or TCP handlers stopping it when a promise they didn't `await` fails (the error is now logged). ([#44](https://github.com/luketurner/webhook-testing-tool/pull/44), [`4e32b57`](https://github.com/luketurner/webhook-testing-tool/commit/4e32b572ee66b95c7fccd5e6373cce056574dfa1))
- The TCP connection page now updates its list of handler executions live. ([#44](https://github.com/luketurner/webhook-testing-tool/pull/44), [`4e32b57`](https://github.com/luketurner/webhook-testing-tool/commit/4e32b572ee66b95c7fccd5e6373cce056574dfa1))

---

## 2.14.0 (2026-12-26)

- Added the [es-toolkit](https://es-toolkit.dev) library to HTTP and TCP handlers as `_`, with autocomplete in the code editor. Use it for things like `_.groupBy`, `_.pick`, `_.isEqual`, and `_.retry`. Handlers that declare their own `_` keep working as before. See [handlers.md](./src/docs/handlers.md) for details. ([#43](https://github.com/luketurner/webhook-testing-tool/pull/43), [`515b245`](https://github.com/luketurner/webhook-testing-tool/commit/515b245502bbef584c9a4ff4f0d4aa09966c2a40))
- Fixed the handler code editor's autocomplete and type checking not matching what HTTP handlers actually get: headers and query parameters are now typed as `[key, value]` pairs, `shared`, `jwt.getJWTError()`, and `resp.statusMessage` are included, and two `jwt` functions that never existed are gone. ([#43](https://github.com/luketurner/webhook-testing-tool/pull/43), [`515b245`](https://github.com/luketurner/webhook-testing-tool/commit/515b245502bbef584c9a4ff4f0d4aa09966c2a40))

---

## 2.13.0 (2026-12-24)

- Added support for receiving email. Set `WTT_SMTP_ENABLED=true` to run an SMTP server (port `2525` by default), and optionally `WTT_SMTP_DOMAINS` to only accept mail for your own domains. Emails show up in a new Emails section of the dashboard, where you can view them rendered (with remote content blocked by default) or raw, inspect headers, and download attachments. MCP clients can read them too. See [emails.md](./src/docs/emails.md) for details. ([#37](https://github.com/luketurner/webhook-testing-tool/pull/37), [`f15b573`](https://github.com/luketurner/webhook-testing-tool/commit/f15b5730ac9a8e6b675f039f220be3847fb0d999))
- Fixed "Copy request as cURL" not escaping shell characters, which meant a request containing something like `$(...)` could run commands when you pasted the copied command into a terminal. Copied cURL commands also now preserve line breaks and binary data in the body. They're written for bash and zsh. ([#33](https://github.com/luketurner/webhook-testing-tool/pull/33), [`f3721d7`](https://github.com/luketurner/webhook-testing-tool/commit/f3721d7802f487f57424fa31d7527d5e2dc55d75))
- Fixed special characters in captured requests not being fully escaped in "Copy request as Fetch". ([#33](https://github.com/luketurner/webhook-testing-tool/pull/33), [`f3721d7`](https://github.com/luketurner/webhook-testing-tool/commit/f3721d7802f487f57424fa31d7527d5e2dc55d75))
- Fixed requests to the ACME challenge URL being able to write fake lines or terminal escapes to the server log when ACME is enabled. ([#34](https://github.com/luketurner/webhook-testing-tool/pull/34), [`dd34ac7`](https://github.com/luketurner/webhook-testing-tool/commit/dd34ac713cb8484839e2cc4867d4b66da156549b))

---

## 2.12.0 (2026-12-22)

- Added mTLS support. Set `WTT_WEBHOOK_MTLS_ENABLED=true` to request client certificates on the HTTPS port, and optionally `WTT_WEBHOOK_MTLS_CA_PATH` to verify them against your own CA. Handlers can also have their own client certificate CA and check the result with `clientCert`. See [tls.md](./src/docs/tls.md) for details. ([#25](https://github.com/luketurner/webhook-testing-tool/pull/25), [`45cf0d0`](https://github.com/luketurner/webhook-testing-tool/commit/45cf0d0c96e26f6c6ff9545c9798f2871e646cfb))
- HTTP/2 is now served on the same port as HTTPS (`WTT_WEBHOOK_SSL_PORT`) when `WTT_WEBHOOK_H2_ENABLED` is set. The separate HTTP/2 port is gone: `WTT_WEBHOOK_H2_PORT` and `WTT_PUBLIC_WEBHOOK_H2_PORT` are now ignored, so point HTTP/2 clients at the HTTPS port instead. ([#16](https://github.com/luketurner/webhook-testing-tool/pull/16), [`8c5970b`](https://github.com/luketurner/webhook-testing-tool/commit/8c5970ba5d9f05df7868f1d4c6702e2e2fa638dc), [`64188d7`](https://github.com/luketurner/webhook-testing-tool/commit/64188d7e322fa0669960fdcbf5dec733667eb3ea), [`48d0df8`](https://github.com/luketurner/webhook-testing-tool/commit/48d0df8cb37454a505db7b25fdb7fd2c0087db6a), [`1c8ba98`](https://github.com/luketurner/webhook-testing-tool/commit/1c8ba98f75f687d57a394027138d5d010134a9a4), [`027c801`](https://github.com/luketurner/webhook-testing-tool/commit/027c801707804011c3c99452b4413467b8a21f1f))
- TLS details are now captured for every HTTPS request, not just HTTP/2, and include the SNI server name, ALPN protocol, and full server certificate. ([#21](https://github.com/luketurner/webhook-testing-tool/pull/21), [`f925686`](https://github.com/luketurner/webhook-testing-tool/commit/f925686240755b27d3b3cfeb4ee2b36a80da672e))
- In `tls_info`, the server's certificate has moved from `peerCertificate` to `localCertificate`. `peerCertificate` is now only the client's certificate, so handlers that read the server's certificate from it need updating. ([#21](https://github.com/luketurner/webhook-testing-tool/pull/21), [`f925686`](https://github.com/luketurner/webhook-testing-tool/commit/f925686240755b27d3b3cfeb4ee2b36a80da672e))
- Renewed Let's Encrypt certificates are now swapped in without closing the HTTPS port or dropping open connections, including when the renewal happens at startup. ([#15](https://github.com/luketurner/webhook-testing-tool/pull/15), [`da484ca`](https://github.com/luketurner/webhook-testing-tool/commit/da484cad12efb451cb472b5bf7538f234c0b98f8), [`ffdca05`](https://github.com/luketurner/webhook-testing-tool/commit/ffdca05ca19550cea35c0fef147ea3864c090cd0))

---

## 2.11.0 (2026-08-06)

- Removes max width clamp for request and TCP connection pages.
- Whacks a variety of bugs relating to using browser features only available in secure contexts -- crypto.randomUUID, navigator.clipboard, and crypto.subtle -- which break when using the site over unencrypted HTTP (e.g. via tailscale).
- Fixed the dashboard freezing with large numbers of stored requests (#3). The
  request list is now paginated, virtualized, and loaded via infinite scroll,
  search runs server-side across all requests, and real-time updates patch the
  list instead of refetching everything.

---

## 2.10.0 (2026-07-13)

- Added first-class support for outgoing HTTP requests (to arbitrary URLs) being sent from HTTP sending UI. Outgoing requests are also recorded in the DB.
- Reworked in-app documentation content and design.
- Fixed a few bugs with TLS cert renewal and self-signed cert generation.
- Fixed incorrectly reported byte count length for TCP connections.

---

## 2.9.0 (2026-07-10)

- HTTP/2 (`h2` over TLS) support for the webhook server on a dedicated port, enabled with `WTT_WEBHOOK_H2_ENABLED`.
- The request event viewer shows HTTP/2 protocol details (ALPN, stream ID, weight, HEADERS frame flags, pseudo-headers, local/remote SETTINGS).
- The request event viewer shows TLS details. These are captured on the HTTP/2 path; they remain unavailable on the HTTP/1 path under Bun ([bun#16834](https://github.com/oven-sh/bun/issues/16834)).
- Request events record `http_version`, shown as a badge in the request list.

---

## 2.8.0 (2026-07-05)

- Add MCP support w/OAuth auth. See [mcp.md](./src/docs/mcp.md) for details. 

---

## 2.7.0 (2025-10-26)

- Add ability to permanently delete requests/connections.
- Add ability to archive requests/connections.
- Add admin CLI with DB administration commands.

---

## 2.6.0 (2025-10-25)

- Add user management page, with ability to change email/password

---

## 2.5.4 (2025-10-19)

- Automatically wrap text when viewing payloads with base64, hex, or binary encodings.
- Fix: Downloading non-textual payloads (e.g. PNGs) now works without mangling the bytes
- Fix: Data written with resp.socket is now being properly flushed
- Finalize RequestEvent and HandlerExecutions when aborting the connection early via resp.socket or AbortSocketError
- Don't treat thrown HandlerErrors as failed handler executions, since the user threw them deliberately to return a specific HTTP status code.

---

## 2.5.3 (2025-10-16)

- add resp.body_raw to types for HTTP handler code editor

---

## 2.5.2 (2025-10-16)

- Add WTT_PUBLIC_WEBHOOK_PORT, WTT_PUBLIC_WEBHOOK_SSL_PORT, and WTT_PUBLIC_TCP_PORT env vars.
- Improve how webhook URLs are listed on the homepage, and add TCP host to the homepage.
- Fixes to how URLs are generated when copying requests as cURL/fetch/raw.
- Fixes duplicate Host headers when copying requests as raw.

---

## 2.5.1 (2025-10-15)

- Fix: Use hash-based routing URL for shared requests

---

## 2.5.0 (2025-10-13)

- Add `resp.socket` property for HTTP handlers to break the HTTP protocol.
- Add AbortSocketError for HTTP handlers to destroy the socket without sending a response.
- Add TCP handler support. TCP handlers are run in response to incoming data, and can use a `send()` function to send data back on the socket.

---

## 2.4.0 (2025-10-11)

- Add `sleep(ms)` function to handler code execution context.
- Enable top-level `await` keywords in handler code.
- Improve copy in manual pages.
- Fix: Request status toast displaying incorrect status after sending test requests.
- Fix: Duration display showing negative numbers for in-progress requests.
- Fix: Duration display for TCP connections not displaying in milliseconds.

---

## 2.3.0 (2025-10-10)

- Switch to hash-based routing to fix issue with nested routes when compiled as a single-file executables (see https://github.com/oven-sh/bun/issues/23431)
- Switch to using @luketurner/bakery for build/release scripts
- Fix issue with referencing manual pages when compiled as a single-file executable
- Fix issue with TCP server not being closed when hot reloading in devleopment mode
- Remove some unnecessary text.
- Fix handler links from homepage.

---

## 2.2.1 (2025-07-29)

- Fixed issue with `process.env.NODE_ENV` being accessed from the browser bundle. `NODE_ENV` is now set to `"production"` and inlined during the build process.

---

## 2.2.0 (2025-07-28)

- Reworked how certificates are generated. `wtt` now creates them automatically if the appropriate environment variables are set -- no longer requires running a separate bash script.
- Add `WTT_DASHBOARD_SSL_ENABLED` for enabling HTTPS for the admin dashboard with self-signed cert.
- Rename `WTT_WEBHOOK_SSL_CERT_PATH` to `WTT_SSL_CERT_PATH` and `WTT_WEBHOOK_SSL_KEY_PATH` to `WTT_SSL_KEY_PATH` to indicate these are not specific to the webhook server anymore.
- Executable names in compressed release files no longer include target (e.g. just `wtt` instead of `wtt-linux-x64`).

---

## 2.1.1 (2025-07-27)

- Compressed release files no longer include a spurious `dist/` directory.

---

## 2.1.0 (2025-07-27)

- Add `WTT_DATA_DIR` environment variable, defaulting to `./data`. Going forward, data will be stored in here instead of `./local`.
- Automatically create the directory for the SQLite DB if it doesn't already exist.

---

## 2.0.0 (2025-07-27)

This is the first official release! Some features are still a work in progress, notably:

- ACME cerficiate retrieval
- Raw TCP connections
