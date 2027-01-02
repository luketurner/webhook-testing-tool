# MCP Server

Webhook Testing Tool includes a built-in [MCP](https://modelcontextprotocol.io) (Model Context Protocol) server, so AI clients like Claude can inspect captured requests and emails, manage webhook handlers and stored files, and debug JWTs.

## Connecting

The MCP server uses the streamable HTTP transport and is available at:

```
{dashboard URL}/mcp
```

For example: `http://localhost:3001/mcp`.

Authentication uses OAuth. When you connect an MCP client, it registers itself automatically and opens a browser window where you sign in to the dashboard and approve the connection. Authorized applications can be reviewed and revoked at any time from the **Manage user** page.

Example (Claude Code):

```
claude mcp add --transport http wtt http://localhost:3001/mcp
```

If the dashboard is deployed behind a reverse proxy, set the `WTT_BASE_URL` environment variable to the public dashboard URL so OAuth token issuance and validation use the correct address.

## Available tools

| Tool | Description |
| --- | --- |
| `send-http-request` | Send a test HTTP request to a path on the webhook server (captured as an inbound event) or to an absolute URL with `external: true` (captured as an outbound event). |
| `list-http-requests` | List metadata for captured HTTP request events. |
| `get-http-request` | Get a full request event, including payloads and handler executions. |
| `archive-http-request` | Archive a request event. |
| `list-tcp-connections` | List metadata for captured TCP connections. |
| `get-tcp-connection` | Get a full TCP connection, including sent/received data. |
| `archive-tcp-connection` | Archive a TCP connection. |
| `list-emails` | List metadata for received emails. |
| `get-email` | Get an email's envelope, headers, bodies, and attachment metadata. The raw source is included with `include_raw: true`. |
| `archive-email` | Archive an email. |
| `list-handlers` | List webhook handlers (without code). |
| `get-handler` | Get a webhook handler, including its code. |
| `create-handler` | Create a new webhook handler. `module_name` defaults to one derived from the name; leave out `method` and `path` for a [module-only handler](./handlers.md#module-only-handlers). |
| `update-handler` | Update fields on an existing webhook handler. Set `method` and `path` to `null` together to make it module-only. |
| `delete-handler` | Permanently delete a webhook handler. |
| `list-files` | List the files and folders in a folder of the [file system](./files.md) (`recursive: true` for everything under it). |
| `get-file` | Get a file's metadata and content: `text` for text files that are valid UTF-8, otherwise `base64`. |
| `write-file` | Create or replace a file from `text` or `base64`, creating missing folders. |
| `create-folder` | Create a folder and any missing parents. |
| `move-file` | Move or rename a file or folder. Never overwrites. |
| `delete-file` | Permanently delete a file, or a folder and everything in it. |
| `inspect-jwt` | Decode a JWT's header and payload (no signature check). |
| `verify-jwt` | Verify a JWT's signature and claims against a key, JWKS, or JWKS URL. |
| `list-manual-pages` | List the built-in manual pages. |
| `get-manual-page` | Read a manual page as markdown. |

Request bodies in `get-http-request` results are decoded. When a body was sent with a `Content-Encoding`, `request_body_encoded` or `response_body_encoded` holds it as sent (base64); otherwise they are null.

Requests that a handler sent with `forward()` are outbound events. Their `parent_request_id` is the ID of the inbound request that the handler was processing.
