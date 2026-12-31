# Inspecting Requests

`wtt` stores every request and response in full — headers, query, and raw body bytes — and the dashboard exists to make sense of them. This page covers what the request view can do.

## Finding requests

The Requests list shows captured requests newest-first and loads them in pages as you
scroll, so a database with thousands of events stays responsive. The search box
filters across the method, URL, status, and response code of every stored
request — not just the ones currently loaded — and new requests appear at the
top of the list in real time as they arrive.

## Payloads

Bodies are stored as raw bytes, so the viewer has to decide how to show them. Two controls decide that.

**Encoding** reinterprets the same bytes as UTF-8, ASCII, Latin-1, Base64, Hex, or Binary. Reach for Hex when a payload is not text, or when you suspect an encoding problem and want to see what actually arrived.

**Raw and Pretty** switch between the bytes as sent and a formatted, syntax-highlighted rendering. Pretty appears for JSON, XML, and HTML.

Two content types get their own treatment. `application/x-www-form-urlencoded` bodies are parsed into a table of fields. `multipart/form-data` bodies are split into their parts, each with its own name, filename, headers, and content; **View Raw** shows the undivided body, boundaries and all.

Every payload can be copied, maximized into a full-screen view, or downloaded. Downloads take their file extension from the `Content-Type` header.

### Compressed bodies

A body sent with a `Content-Encoding` (`gzip`, `deflate`, `br` or `zstd`, up to three of them) is stored decoded, so the viewer, search and handlers see the real content. The bytes as they were sent are kept alongside it. This applies to every request and response: inbound and outbound, HTTP/1.1 and HTTP/2, and responses that a handler passed on from `forward()`.

When a body was decoded, its panel has a **Decoded** / **As sent (gzip)** toggle, named after its `Content-Encoding`. The as-sent view opens in Hex, since compressed data isn't text, and its download is the compressed bytes. A body that couldn't be decoded (an unknown encoding, or corrupt data) is stored as it was sent, with no toggle. Requests recorded before this was added keep the body they were stored with.

The log decodes at most 10 MB, and stores a larger body as it was sent. For an external request sent from the dashboard or the MCP `send-http-request` tool, the response body returned to the sender is decoded up to 100 MB.

## Copying a request

**Copy request as…** re-expresses a captured request as something you can paste elsewhere:

- **cURL** — a shell command for bash or zsh. Header, body and URL values are quoted, so the shell never interprets them. The command is plain ASCII: control and non-ASCII characters appear as escapes inside `$'...'` (`é` becomes `\303\251`). Bodies are still sent byte for byte, but header values with non-ASCII bytes are not: they're recorded as Latin-1 and sent back as UTF-8. A body that contains NUL bytes or isn't valid UTF-8 (compressed or binary data) is piped into cURL with `printf` instead, so the same bytes are sent.
- **Fetch** — Node.js `fetch` source.
- **Raw** — the HTTP/1.1 request text.

**Copy response as…** offers Raw HTTP.

For a compressed body, both dialogs ask which **Body** to copy:

- **Editable** (the default) — the decoded body, without the `Content-Encoding` and `Content-Length` headers, so you can change it and send it as it is.
- **As sent** — the exact compressed bytes with the original headers. cURL pipes them in with `printf`, Fetch passes them as a `Buffer`, and Raw HTTP shows bytes that aren't printable as `\xNN` escapes.

**Resend request** sends the body as it was sent, so that it matches its `Content-Encoding`.

Generated URLs use the public host and port from your [configuration](./configuration.md), so a command copied from a deployed instance points at the deployed instance.

## Timestamps

Every timestamp in the dashboard opens a popover showing the same instant as an ISO 8601 string, as Unix seconds, as Unix milliseconds, and in any timezone you pick. Useful when a webhook's payload and its arrival time disagree.

## Authorization headers

An `Authorization` header has an **Inspect authorization** button beside its value that opens a parsed view. `wtt` recognizes:

- **Basic** — decoded username and password.
- **Digest** — realm, nonce, response, algorithm, qop, and the rest.
- **Bearer** — the raw token.
- **JWT** — decoded header and payload, with a link into the JWT inspector.
- **HMAC** — algorithm and signature, with verification.

## Signatures

Webhook providers sign their payloads, and a signature that fails to verify is a miserable thing to debug blind. `wtt` recognizes the common signature headers — `x-hub-signature` and `x-hub-signature-256` (GitHub), `x-gitea-signature`, `x-gitlab-signature`, and the generic `x-signature` — and offers **Inspect signature** for them the same way.

Paste the shared secret and `wtt` recomputes the HMAC over the exact bytes it received and compares it against the header, in constant time. SHA-1, SHA-256, and SHA-512 are supported. Because it signs the recorded body rather than a re-serialized copy, a mismatch means the signature really is wrong.

## JWTs

The JWT inspector decodes a token into its header, payload, and signature, showing each raw and as formatted JSON.

To verify a signature, supply a key set: paste a JWKS, or give a JKU that `wtt` fetches. It selects the key by `kid`, falling back to matching on algorithm, and checks the signature along with the `exp` and `nbf` claims. Failures say which check failed rather than merely reporting invalidity.

Handlers can verify JWTs automatically on every matching request. See [Handlers](./handlers.md).

## Forwarded requests

When a [handler](./handlers.md) passes a request on to another server with `forward()`, the page for the original request has a **Forwarded requests** section. It lists the method, URL, status, and duration of each call, and links to the call's own entry in the request log, where you can see exactly what was sent and what came back.

That entry has an **Outbound** badge and a **Forwarded from** link back to the original request. Deleting the original request keeps the forwarded one, without the link.

## Resending a request

**Resend request** in a request's actions menu sends the same request to the webhook server again, and **Create handler for request** opens a new handler with its method and path filled in. Both are disabled for a request whose method `wtt` can't send or match a handler on, such as `PROPFIND`: `wtt` sends only `GET`, `POST`, `PUT`, `DELETE`, `OPTIONS`, `HEAD` and `PATCH`. **Copy request as...** still works and keeps the method as recorded.

## Sharing

**Share request** mints a random 32-character token and gives you a link to `/#/shared/<token>`.

Anyone holding that link can view the request and its response without logging in. That is the point, and it is also the caveat: the token is the only credential. There is no expiry and no second check. Handler executions are withheld from the shared view, so your handler code is not exposed, and so are links to forwarded requests, but headers and bodies are shown in full — share a request only after you know what is in it.

**Disable sharing** revokes the token immediately. A new share generates a new one; the old link stays dead.

## Archiving

Archiving hides a request without deleting it. To archive a request, open it and choose **Archive request** from its actions menu; on an archived request the same item reads **Unarchive request**. **Archive All** in the list's actions menu archives every request at once. Archived requests stay out of the list until you ask for them, and remain readable through the API and through the [MCP server](./mcp.md), whose `list-http-requests` tool takes an `include_archived` flag.
