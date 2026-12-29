# Emails

`wtt` can receive email. It runs a small SMTP server that stores every message it accepts and shows it in the dashboard, both rendered the way a mail client would show it and raw.

It only receives. It never relays, forwards, or replies to anything, and there are no handlers for emails.

## Turning it on

The SMTP server is off by default. Turn it on with:

```bash
export WTT_SMTP_ENABLED=true

# optional, but recommended on a public host
export WTT_SMTP_DOMAINS=mail.example.com
```

It listens on port `2525`. Send it a message with curl:

```bash
printf 'From: me@example.com\r\nTo: you@mail.example.com\r\nSubject: Hello\r\n\r\nIt works!\r\n' > hello.eml

curl smtp://localhost:2525 \
  --mail-from me@example.com \
  --mail-rcpt you@mail.example.com \
  -T hello.eml
```

The variables are listed in [Configuration](./configuration.md).

## Receiving mail from the internet

Any program you can point at a host and port can send to `wtt` directly. To receive mail from other mail servers, you also need:

1. **An address record** for the host `wtt` runs on, such as `wtt.example.com`.
2. **An MX record** for the domain you want to receive mail for, pointing at that host:

   ```
   mail.example.com.  MX  10  wtt.example.com.
   ```

   Use a domain or subdomain that doesn't already receive mail. An MX record on your main domain would redirect all of its mail to `wtt`.
3. **Port 25, reachable from the internet.** Mail servers only deliver to port 25. Ports below 1024 usually need root, so forward port 25 to `2525` in your router, container, or load balancer, and set `WTT_PUBLIC_SMTP_PORT=25` so the dashboard shows the right port. Some hosting providers and most home connections block inbound port 25.

On Fly, `fly.toml` has a commented-out service to start from. It needs a dedicated IPv4 address (`fly ips allocate-v4`), because a shared one can't route plain SMTP.

## Which mail is accepted

By default `wtt` accepts mail for any address at any domain. On a public host that will collect spam, and nothing is deleted automatically, so set `WTT_SMTP_DOMAINS` to a comma-separated list of the domains you use. Mail for other domains is refused. Subdomains must be listed separately.

| Reply | When |
| --- | --- |
| `250` | The message was saved. |
| `421` | Too many clients are connected (more than 25), or the client was idle for a minute. |
| `451` | The message couldn't be saved. Mail servers try again later. |
| `452` | More than 100 recipients. |
| `550` | The recipient's domain is not in `WTT_SMTP_DOMAINS`. |
| `552` | The message is larger than `WTT_SMTP_MAX_SIZE` (10 MB by default). |

There is no authentication: `AUTH` is not supported, and anyone who can reach the port can send you mail.

## Encryption

`wtt` offers `STARTTLS` when it has a certificate:

- The one the HTTPS webhook server uses, if that server is on. This includes certificates from Let's Encrypt, and renewed ones take effect without a restart.
- Otherwise, the files at `WTT_SSL_CERT_PATH` and `WTT_SSL_KEY_PATH`, if both exist.

If there is no certificate, `STARTTLS` is not offered. Turning on SMTP alone does not generate one. Encryption is always optional for the sender, and implicit TLS (port 465) is not supported. See [TLS](./tls.md) for setting up certificates.

## In the dashboard

The **Emails** list shows messages as they arrive, and searches by subject, sender, and recipient. Emails can be archived to hide them without deleting them, with the **Archive** button on an email's page (it reads **Unarchive** on an archived email); **Show archived** brings them back into view.

Opening an email shows two cards. **Message** has what the email says about itself. **SMTP Envelope** has what the sending server said when it delivered it: the real sender and recipients, its address and `HELO` name, and whether the connection was encrypted. The two often differ, for example for mailing lists and `Bcc`. A message delivered to several recipients at once is stored as one email.

Below that are five tabs:

| Tab | Contents |
| --- | --- |
| **Rendered** | The HTML body, or the plain-text body if there is no HTML. |
| **Text** | The plain-text body, if the sender included one. |
| **Headers** | Every header in its original order, including duplicates. Encoded values are shown as received. Only the first 256 KiB of headers are listed. |
| **Attachments** | Name, type, and size of each attachment, with a download button. Inline images, and inline text or HTML files that have a name, are included and marked **Inline**. |
| **Raw** | The source of the message. **Download .eml** saves it byte for byte. |

If a message is too broken to parse, its headers and source are still available.

### Remote content

Emails can be hostile, so the rendered view is sandboxed: scripts and forms don't work, and nothing is loaded from other servers. That includes tracking pixels, so opening an email doesn't tell the sender you read it.

**Load remote content** allows images, styles, and fonts from other servers for the email you are looking at. The choice isn't remembered. Links open in a new tab, except links to another part of the same email, which scroll to it. SVG animations made with `<animate>` or `<set>` don't run.

Browsers and mail clients differ in what HTML they support, so treat the rendered view as an approximation.

## Limits

- SPF, DKIM, and DMARC are not checked. The headers are shown as they arrived, and a sender address can be forged.
- Behind a proxy, the client address is the proxy's.

AI agents can read emails too, through the `list-emails` and `get-email` tools. See [MCP server](./mcp.md).
