# Webhook Testing Tool (wtt)

> [!WARNING]
> **AI Disclosure:** This project, including code and documentation, is an experimental testbed for AI-assisted development. While I do review (most) code changes, and I use the app myself, I deliberately remain more "hands-off" on this project than I do with others. (Side note, this README itself is still human written/maintained, with AI input only for corrections.)

<div style="max-width:500px; margin:auto;">

![Screenshot of the app](./docs/wtt_request.png)

</div>

`wtt` is an open-source alternative to webhook testing tools like https://webhook.site, plus some powerful extra [features](#features). It's designed for easy and lightweight self-hosting:

- **Single-file executable**: Released as a single-file executable for easy, zero-dependency deployment. Just download and run the binary.
- **No external database**: Uses SQLite and the local filesystem for data storage. There is no need for an external database.
- **Configured with environment variables**: Exclusively configured via environment variables. See [Configuration](#configuration) section for details.
- **Single-user login**: The `wtt`admin dashboard supports email/password authentication. The admin user's email and password are configured via environment variables.
- **HTTPS support with Let's Encrypt**: Supports built-in TLS termination using either self-signed certificates or Let's Encrypt certificates via the `http-01` ACME challenge. (Let's Encrypt support is WIP)

## Features

- **:ear: Responds to HTTP requests**: Automatically responds with a `200 OK` to any incoming HTTP request.
- **:screwdriver: Typescript response handlers**: Write custom response logic using Typescript handlers with Intellisense (uses an embedded Monaco editor and compiles with Bun's transpiler).
    - **Middleware pattern**: Multiple handlers can run per request in a middleware-like pattern.
    - **Persistent state**: Handlers can share state local to a given request, or globally (a persistent pseudo-DB for sharing data across multiple requests).
    - **Protocol Breakers**: Handlers can write non-HTTP data and terminate socket connections to test client behavior when the HTTP protocol is broken.
- **:world_map: Admin dashboard**: Authenticated Web UI exposed on a separate port from the main webhook server.
- **:card_file_box: Stores everything**: All requests and responses, handler execution state, etc. are stored in the SQLite DB and viewable in the dashboard.
- **:shield: TLS Termination**: Supports TLS termination via self-signed certificate, your own certificate, or Let's Encrypt (Let's Encrypt support is WIP). Inspect TLS details like negotiated version and cipher.
    - **mTLS support**: Enable mTLS to request, inspect, and verify client certificates, with per-handler CAs.
- **:incoming_envelope: HTTP/2 Support**: Supports inspecting h2 protocol (HTTP/2 over TLS) fields including pseudo-headers, settings, stream ID, etc.
- **:art: Prettify payloads**: Display payloads in "pretty" mode (formatted and syntax highlighted -- XML/JSON/urlencoded only) or "raw" mode (exactly what you got).
- **:mag: Multiple encodings**: Display payloads in multiple encodings: UTF8, Latin-1, base64, hex, and binary.
- **:floppy_disk: Downloading**: Download payloads with automatic filetype detection (based on Content-Type).
- **:jigsaw: Multipart payloads**: Inspect multipart payload parts individually, or view the entire raw multipart body.
- **:watch: Timestamp inspector**: View timestamps in multiple formats and different timezones.
- **:lock_with_ink_pen: Authorization inspector**: Parse and inspect Authorization header schemes -- Basic, Digest, Bearer, etc.
- **:toolbox: JWTs**: Detect, parse, and verify JWTs from the dashboard. Verification requires private key to be provided. Handlers have access to a suite of JWT utility functions to inspect and verify automatically.
- **:balance_scale: HMAC**: Detect, parse, and verify HMAC signatures from the dashboard, e.g. those sent in `X-Signature-*` headers.
- **:writing_hand: Copy as...**: View and copy requests as cURL, Fetch, or Raw HTTP.
- **:loudspeaker: Sharing**: Generate unique, unauthenticated URLs to share requests/responses with others.
- **:salt: TCP connections**: Accepts arbitrary TCP connections on a separate port. View all data sent/received on the connection in the dashboard.
    - **TCP Handler**: Write custom TCP handler logic using Typescript. Handler is called when data is received and can send data back.
- **:email: Emails**: Optionally receives email over SMTP. View messages rendered as in a mail client (with remote content blocked by default), or inspect headers, attachments, and the raw source. See [emails.md](./src/docs/emails.md).
- **:robot: MCP Server**: Connect to `wtt` with your AI agent of choice to automate testing workflows. See [mcp.md](./src/docs/mcp.md).
- **:outbox_tray: Send HTTP Requests**: In addition to receiving HTTP requests, `wtt` can also send requests to arbitrary URLs and log the response. See [sending-requests.md](./src/docs/sending-requests.md).
- **:arrow_forward: Configurable forwarding**: Handlers can forward HTTP requests to downstream systems, with optional URL rewriting, header editing, etc. Allows `wtt` to serve as a reverse proxy for inspecting traffic or kludging apps together (note, I don't recommend using `wtt` as a reverse proxy in security-related contexts or with sensitive data).

## Limitations

- Does not support multi-user login. (Users are expected to deploy their own instance of `wtt` instead of sharing.)
- Reliance on SQLite means horizontal scaling is tricky. I recommend running `wtt` with a single pod/container and SQLite stored in a persistent volume. You could probably make horizontal scaling work with [Litestream](https://litestream.io/) or something, but I haven't tried it.

## Documentation

These pages are also available as an in-app manual, from the **Documentation** menu in the dashboard header.

Receiving traffic:

- [Webhook server](./src/docs/webhook-server.md) -- the HTTP listeners and what gets recorded.
- [TLS](./src/docs/tls.md) -- self-signed certificates, your own certificates, and Let's Encrypt.
- [HTTP/2](./src/docs/http2.md) -- serving `h2` and inspecting pseudo-headers, streams, and SETTINGS.
- [TCP connections](./src/docs/tcp-connections.md) -- the raw TCP server.
- [Emails](./src/docs/emails.md) -- receiving email over SMTP.

Working with requests:

- [Sending requests](./src/docs/sending-requests.md) -- send a test request, or replay a captured one.
- [Inspecting requests](./src/docs/inspecting-requests.md) -- payload encodings, JWTs, HMAC signatures, and sharing.

Writing responses:

- [Handlers](./src/docs/handlers.md) -- respond to HTTP requests with Typescript.
- [TCP handlers](./src/docs/tcp-handlers.md) -- respond to TCP data with Typescript.
- [MCP server](./src/docs/mcp.md) -- connect an AI agent to `wtt`.

Reference:

- [Configuration](./src/docs/configuration.md) -- every environment variable.
- [Admin CLI](./src/docs/cli.md) -- reset the login, export the database.

## Quickstart

1. Download the archive for your platform from the [latest release](https://github.com/luketurner/webhook-testing-tool/releases/latest).
2. Extract the executable from your archive:

```bash
# example -- replace archive name with the one for your platform
tar -xf wtt-linux-x64.tar.gz
```

3. Set required environment variables:

```bash
# Enable HTTPS for the admin dashboard with a self-signed cert. Requires openssl to be installed
# Not necessary if hosted behind a reverse proxy that terminates TLS, e.g. on Fly,
# or if you're fine with sending credentials over plain HTTP.
export WTT_DASHBOARD_SSL_ENABLED=true

# Set a secure password
export WTT_ADMIN_PASSWORD="mysupersecurepassword"

# Create secret required by authentication library
export BETTER_AUTH_SECRET="$(openssl rand -base64 32)"
```

4. Run the app:

```bash
./wtt
```

5. Open the admin dashboard at http://localhost:3001 (or https://localhost:3001 if `WTT_DASHBOARD_SSL_ENABLED=true`). Login with username `admin@example.com` and your configured password.
6. Send a test request to the webhook server (served on `http://localhost:3000` by default):

```bash
curl http://localhost:3000/hello
```

7. Observe the request you just sent appears in the admin dashboard UI.

### Docker

There are two example Dockerfiles for deploying `wtt`:

- The [release.Dockerfile](./release.Dockerfile) uses a base `alpine` image and `curl` to download the latest `wtt` release from Github. You should normally use this. You may want to adjust the Dockerfile to pin the download to a specific version instead of pulling the latest one if you want consistent behavior with no breaking changes.
- The [development.Dockerfile](./development.Dockerfile) builds `wtt` from source. You should use this if you want to test unreleased code.

### Fly.io

All you need to deploy on [Fly.io](https://fly.io/) are two files:

- The sample [release.Dockerfile](./release.Dockerfile)
- The sample [fly.toml](./fly.toml)

Steps:

1. Download those two files into the same directory.
2. Edit the `app` value in the `fly.toml` to something unique for your app.
3. Edit the `WTT_BASE_URL` value in the `fly.toml` to match your app name (`https://$APP_NAME.fly.dev:8000`). This is the public dashboard URL, used as the OAuth issuer so MCP clients can authenticate. (If you skip this, the dashboard still works but MCP clients won't be able to connect.)
4. Run the following commands (changing secret and region values as needed):

```bash
flyctl launch --no-deploy
flyctl secrets set WTT_ADMIN_USERNAME=you@example.com WTT_ADMIN_PASSWORD=yoursecretpassword BETTER_AUTH_SECRET="$(openssl rand -base64 32)"
flyctl volumes create -s 1 -r sea data
flyctl deploy
```

Once deployed, you can access your app at the following URLs:

- Admin dashboard: `https://$APP_NAME.fly.dev:8000/`
- Webhook server (HTTP): `http://$APP_NAME.fly.dev`
- Webhook server (HTTPS): `https://$APP_NAME.fly.dev`
- TCP server: `$APP_NAME.fly.dev:3002`
- MCP server (for AI clients like Claude): `https://$APP_NAME.fly.dev:8000/mcp`

## Configuration

`wtt` is configured exclusively via environment variables. Every variable, with its default, is documented in the [configuration manual page](./src/docs/configuration.md).

## Admin commands

The `wtt` executable doubles as a CLI tool for database administration tasks, like resetting login information and exporting the DB. This is how you get back in if you forget your admin username or password.

See the [admin CLI manual page](./src/docs/cli.md).

## Local testing

Requirements:

- [Bun](https://bun.sh/), at the version in [.tool-versions](./.tool-versions)
- `openssl` (used by the tests)

```bash
# install dependencies
bun install

# run the server
bun run dev

# run automated tests
bun run test
```

View the UI at http://localhost:3001/ (login with user `admin@example.com` / password `admin123` for local development)

Some other useful commands:

```bash
# production build
bun run build

# Publish a new release: in a PR, add a CHANGELOG.md entry and bump the
# package.json version. Merging it to main tags the version and publishes the release.
```

## AI-assisted development

This repo is a testbed for AI-assisted development paradigms. I've gone through a few iterations. Currently, I use an AI "software factory" approach:

1. Issues are managed with an issue steward agent. The agent grills the issue creator for additional context, then proposes an implementation plan for the user to approve. (Currently, this only runs for issues I create.)
2. When the user approves a plan, a PR is created for the issue. The PR has functional testing evidence, including UI screenshots.
3. A separate agent is kicked off to perform adversarial code and security review. The agents talk to each other for a while. (Currently, this only runs for PRs I create.)
4. (Optional) I can stand up a private cloud "preview deployment" for any PR by writing a `/sandbox` comment.
5. Simple PRs are merged automatically. Complex or security-adjacent ones are sent to a human (me) for review.
6. Every 48h, a release agent will bundle together the changes since the last release, write a changelog, and publish a new version.

Products used:

- Agents run in [Claude Code](https://claude.com/product/claude-code) cloud sandboxes. Claude does not have access to my computer.
- PR preview deployments are hosted in [Agent37](https://www.agent37.com/).
