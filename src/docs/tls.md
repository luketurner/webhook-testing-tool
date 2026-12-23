# TLS

`wtt` can terminate TLS on the webhook server (HTTPS, and HTTP/2 when enabled) and the admin dashboard. Certificates come from one of three places: a self-signed certificate `wtt` generates, a certificate you supply, or Let's Encrypt over ACME.

The [SMTP server](./emails.md) uses the same certificates for `STARTTLS`. The [TCP server](./tcp-connections.md) does not support TLS.

## Self-signed certificates

This is the default. Enable a TLS listener and `wtt` generates a certificate on startup if none exists:

```bash
# HTTPS webhook server on port 3443
export WTT_WEBHOOK_SSL_ENABLED=true

# HTTPS admin dashboard, on the same port as the HTTP dashboard
export WTT_DASHBOARD_SSL_ENABLED=true
```

Generation shells out to `openssl`, which must be on your `PATH`. The certificate is RSA-4096, valid for 365 days, and lands at `WTT_SSL_CERT_PATH` and `WTT_SSL_KEY_PATH` (by default `data/certs/cert.pem` and `data/certs/key.pem`).

Three things about the generated certificate are worth knowing:

- Its subject is `CN=localhost` and it carries **no subject alternative names**. Clients that verify hostnames will reject it when you connect by IP address or by any name other than `localhost`.
- `wtt` generates it only when **both** the certificate and the key are missing. Delete both to force a fresh one.
- Nothing regenerates it when it expires. After a year, delete both files and restart.

Because the certificate is self-signed, clients must be told to skip verification:

```bash
curl -k https://localhost:3443/hello
```

## Bringing your own certificate

Point `WTT_SSL_CERT_PATH` and `WTT_SSL_KEY_PATH` at a PEM certificate and key of your own. `wtt` leaves existing files alone, so nothing is overwritten.

This is the only way to give the **dashboard** a certificate a browser will trust. `WTT_DASHBOARD_SSL_ENABLED` reads from these two paths and never consults ACME.

## Let's Encrypt (ACME)

> ACME support is a work in progress. Read the limitations below before relying on it.

```bash
export WTT_ACME_ENABLED=true
export WTT_WEBHOOK_SSL_ENABLED=true
export WTT_ACME_DOMAINS=example.com,www.example.com
export WTT_ACME_EMAIL=admin@example.com

# issue untrusted certs against generous rate limits while you experiment
export WTT_ACME_STAGING=true
```

`wtt` requests a certificate for every domain in `WTT_ACME_DOMAINS` and stores it, along with the ACME account key, under `WTT_ACME_CERT_PATH`. Certificates are used by the HTTPS webhook listener, which also serves [HTTP/2](./http2.md) when enabled. If the ACME exchange fails at startup, `wtt` falls back to the self-signed certificate, and failing that serves cleartext HTTP only.

### Validation happens on the webhook port

`wtt` answers the `http-01` challenge from a route on the **cleartext webhook listener**, at `/.well-known/acme-challenge/:token`. It never binds port 80 itself.

Let's Encrypt always validates `http-01` by connecting to port 80 of your domain. To satisfy it you must either set `WTT_WEBHOOK_PORT=80` or put a proxy in front that forwards `/.well-known/acme-challenge/` to whichever port the webhook server is on. Your domain must resolve to the instance.

### Renewal

`wtt` treats a certificate as valid while it has more than 30 days to run. It checks 60 seconds after startup and every 24 hours thereafter, and requests a replacement when the certificate falls inside that window.

When a renewal succeeds the new certificate takes effect immediately: `wtt` swaps it onto the live HTTPS listener, and the [SMTP server](./emails.md) if it is on, in place, without closing the port or restarting. New connections get the renewed certificate; connections that are already open are not affected.

The renewal check runs whenever ACME is enabled and the HTTPS listener is on (`WTT_WEBHOOK_SSL_ENABLED` or `WTT_WEBHOOK_H2_ENABLED`). New connections get the renewed certificate whether they use HTTP/1.1 or HTTP/2.

## Inspecting TLS on a request

Every request to the HTTPS port, over HTTP/1.1 or [HTTP/2](./http2.md), gains a **TLS** section in the dashboard. It shows:

- The negotiated TLS version (e.g. `TLSv1.3`) and cipher suite, plus the cipher's IANA name when it differs from the OpenSSL name.
- The ALPN protocol the connection agreed on: `http/1.1` or `h2`.
- The SNI server name the client asked for, when it sent one.
- Whether the TLS session was resumed or new.
- The **Server certificate** the connection used: subject, issuer, validity window, serial number, key size, and SHA-1 and SHA-256 fingerprints. When the certificate is rotated (for example by an ACME renewal), each request shows the certificate its own connection used.

Requests to the cleartext listener have no TLS section.

When [mutual TLS](#mutual-tls-client-certificates) is on, the section also shows a **Client certificate** with a badge: **Verified**, **Not verified** (with the reason), or **Not presented**.

In `tls_info`, `localCertificate` is the server's certificate and `peerCertificate` is the client's certificate. A `peerCertificate` is only recorded when mTLS is on and the client sent one. Requests recorded by older versions have no `localCertificate`, and their `peerCertificate` is the server's own certificate (the dashboard labels it as a peer certificate captured by an older version).

The same data is stored as the request's `tls_info` field, which [handlers](./handlers.md) can read as `ctx.requestEvent.tls_info`:

```json
{
  "protocol": "TLSv1.3",
  "cipher": { "name": "TLS_AES_256_GCM_SHA384", "standardName": "TLS_AES_256_GCM_SHA384", "version": "TLSv1.3" },
  "isSessionReused": false,
  "serverName": "localhost",
  "alpnProtocol": "http/1.1",
  "localCertificate": {
    "subject": { "CN": "localhost", "O": "Organization" },
    "issuer": { "CN": "localhost", "O": "Organization" },
    "valid_from": "Dec 20 23:37:47 2026 GMT",
    "valid_to": "Dec 20 23:37:47 2027 GMT",
    "serialNumber": "53B6C4FCF660F72D0DAA60E18480D27939A6387A",
    "bits": 4096,
    "fingerprint": "DC:D6:AC:…",
    "fingerprint256": "2B:07:CC:…"
  }
}
```

## Mutual TLS (client certificates)

By default the HTTPS port never asks clients for a certificate. Turn on mutual TLS (mTLS) to have it ask every client, over HTTP/1.1 and HTTP/2:

```bash
export WTT_WEBHOOK_SSL_ENABLED=true
export WTT_WEBHOOK_MTLS_ENABLED=true

# optional: the CA bundle to verify client certificates against
export WTT_WEBHOOK_MTLS_CA_PATH=/etc/wtt/client-ca.pem
```

`wtt` is a debugging tool, so **no connection is ever refused** over its certificate. A client that sends no certificate, or one that doesn't verify, is still served, and the request records what happened:

| `tls_info` field | Meaning |
| --- | --- |
| `clientCertRequested` | `true` when the listener asked for a certificate. |
| `authorized` | `true` when the client's certificate chains to `WTT_WEBHOOK_MTLS_CA_PATH` (or, if that's unset, the default public roots, which most test certificates won't chain to). |
| `authorizationError` | Why it didn't verify, e.g. `DEPTH_ZERO_SELF_SIGNED_CERT`. Absent when no certificate was sent. |
| `peerCertificate` | The client's certificate: subject, issuer, validity, serial number, subject alternative names, and SHA-1 and SHA-256 fingerprints. Absent when none was sent. |

Try it with curl (`-k` skips checking the server's own self-signed certificate):

```bash
curl -k --cert client.pem --key client.key https://localhost:3443/hello
```

To accept or reject requests by certificate, configure a **client certificate CA** on a [handler](./handlers.md). Each handler checks the certificate against its own CA and its code decides what to do, so different paths can trust different CAs.

Things to know:

- The certificate is requested during the TLS handshake, before `wtt` sees the request, so asking is all-or-nothing for the port. Browsers may show a certificate picker on the HTTPS port while mTLS is on, which is why it's off by default.
- `WTT_WEBHOOK_MTLS_CA_PATH` is read at startup; restart to pick up changes. ACME renewals keep it.
- The admin dashboard's HTTPS and the [TCP server](./tcp-connections.md) never request client certificates, and "Send request" can't send one.
