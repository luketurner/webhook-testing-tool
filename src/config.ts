import "@/server-only";
import { join } from "path";
import { z } from "zod/v4";

export const NODE_ENV = process.env.NODE_ENV;
export const DEV = NODE_ENV === "development";
export const PROD = NODE_ENV === "production";
export const TEST = NODE_ENV === "test";

if (!process.env.BETTER_AUTH_SECRET && PROD)
  throw new Error(
    "Using default BETTER_AUTH_SECRET, which is prohibited in production mode. You should set this to a secret value.",
  );

export const ADMIN_USERNAME =
  process.env.WTT_ADMIN_USERNAME || "admin@example.com";

export const DATA_DIR = process.env.WTT_DATA_DIR || "data";

export const DB_FILE = TEST
  ? ":memory:"
  : process.env.WTT_DB_FILE || join(DATA_DIR, "data.sqlite");

if (!process.env.WTT_ADMIN_PASSWORD && PROD)
  throw new Error(
    "Using default password for admin dashboard, which is prohibited in production mode. You should set WTT_ADMIN_PASSWORD to a secret value.",
  );
export const ADMIN_PASSWORD = process.env.WTT_ADMIN_PASSWORD || "admin123";

export const WEBHOOK_PORT = parseInt(
  process.env.WTT_WEBHOOK_PORT || "3000",
  10,
);
export const PUBLIC_WEBHOOK_PORT = process.env.WTT_PUBLIC_WEBHOOK_PORT
  ? parseInt(process.env.WTT_PUBLIC_WEBHOOK_PORT, 10)
  : undefined;

export const ADMIN_PORT = parseInt(process.env.WTT_ADMIN_PORT || "3001", 10);

// Public base URL of the admin dashboard. Used as the OAuth issuer and token
// audience for the MCP server, so it must be stable and externally reachable.
export const BASE_URL =
  process.env.WTT_BASE_URL ||
  process.env.BETTER_AUTH_URL ||
  `http${process.env.WTT_DASHBOARD_SSL_ENABLED === "true" ? "s" : ""}://localhost:${ADMIN_PORT}`;
export const EXCLUDE_HEADERS = process.env.WTT_EXCLUDE_HEADERS ?? "";
export const EXCLUDE_HEADER_MAP = EXCLUDE_HEADERS.split(",").reduce(
  (obj, k) => {
    if (k) obj[k] = true;
    return obj;
  },
  {},
);

// SSL/TLS Configuration
export const WEBHOOK_SSL_ENABLED =
  process.env.WTT_WEBHOOK_SSL_ENABLED === "true";
export const WEBHOOK_SSL_PORT = parseInt(
  process.env.WTT_WEBHOOK_SSL_PORT || "3443",
  10,
);
export const PUBLIC_WEBHOOK_SSL_PORT = process.env.WTT_PUBLIC_WEBHOOK_SSL_PORT
  ? parseInt(process.env.WTT_PUBLIC_WEBHOOK_SSL_PORT, 10)
  : undefined;
export const SSL_CERT_PATH =
  process.env.WTT_SSL_CERT_PATH || join(DATA_DIR, "certs/cert.pem");
export const SSL_KEY_PATH =
  process.env.WTT_SSL_KEY_PATH || join(DATA_DIR, "certs/key.pem");
export const DASHBOARD_SSL_ENABLED =
  process.env.WTT_DASHBOARD_SSL_ENABLED === "true";

// HTTP/2 Configuration
// AIDEV-NOTE: HTTP/2 is an ALPN option on the HTTPS port (WTT_WEBHOOK_SSL_PORT):
// when enabled, that listener serves both HTTP/1.1 and HTTP/2. Enabling it starts
// the HTTPS listener even if WTT_WEBHOOK_SSL_ENABLED is not set.
export const WEBHOOK_H2_ENABLED = process.env.WTT_WEBHOOK_H2_ENABLED === "true";

// Mutual TLS (client certificates)
// AIDEV-NOTE: When enabled, the HTTPS listener asks every client for a
// certificate but never refuses a connection over it (rejectUnauthorized is
// always false). WTT_WEBHOOK_MTLS_CA_PATH is the optional PEM bundle the
// connection-level check (tls_info.authorized) verifies against.
export const WEBHOOK_MTLS_ENABLED =
  process.env.WTT_WEBHOOK_MTLS_ENABLED === "true";
export const WEBHOOK_MTLS_CA_PATH =
  process.env.WTT_WEBHOOK_MTLS_CA_PATH || undefined;

// ACME/Let's Encrypt Configuration
export const ACME_ENABLED = process.env.WTT_ACME_ENABLED === "true";
export const ACME_DOMAINS = process.env.WTT_ACME_DOMAINS
  ? process.env.WTT_ACME_DOMAINS.split(",").map((d) => d.trim())
  : [];
export const ACME_EMAIL = process.env.WTT_ACME_EMAIL || "";
export const ACME_DIRECTORY_URL =
  process.env.WTT_ACME_DIRECTORY ||
  "https://acme-v02.api.letsencrypt.org/directory";
export const ACME_CERT_PATH =
  process.env.WTT_ACME_CERT_PATH || join(DATA_DIR, "acme-certs");
export const ACME_STAGING = process.env.WTT_ACME_STAGING === "true";

// AIDEV-NOTE: Validated strictly, like WTT_SMTP_MAX_SIZE, because a value
// that parsed to NaN would silently turn the limit off.
const byteSizeSchema = (name: string) =>
  z.coerce.number(`${name} must be a number of bytes`).int().positive();

// Largest request body the webhook server accepts, as sent and once decoded.
export const MAX_BODY_SIZE = byteSizeSchema("WTT_MAX_BODY_SIZE").parse(
  process.env.WTT_MAX_BODY_SIZE || 1024 * 1024,
);

// Largest file that can be stored in the file system (see src/files).
export const MAX_FILE_SIZE = byteSizeSchema("WTT_MAX_FILE_SIZE").parse(
  process.env.WTT_MAX_FILE_SIZE || 1024 * 1024,
);

// TCP Server Configuration
export const TCP_PORT = parseInt(process.env.WTT_TCP_PORT || "3002", 10);
export const PUBLIC_TCP_PORT = process.env.WTT_PUBLIC_TCP_PORT
  ? parseInt(process.env.WTT_PUBLIC_TCP_PORT, 10)
  : undefined;

// SMTP Server Configuration
export const SMTP_ENABLED = process.env.WTT_SMTP_ENABLED === "true";
export const SMTP_PORT = parseInt(process.env.WTT_SMTP_PORT || "2525", 10);
export const PUBLIC_SMTP_PORT = process.env.WTT_PUBLIC_SMTP_PORT
  ? parseInt(process.env.WTT_PUBLIC_SMTP_PORT, 10)
  : undefined;
// Recipient domains to accept mail for. Empty accepts any domain.
export const SMTP_DOMAINS = (process.env.WTT_SMTP_DOMAINS ?? "")
  .split(",")
  .map((d) => d.trim().toLowerCase())
  .filter(Boolean);
// AIDEV-NOTE: Validated strictly because a value that parsed to NaN would
// silently turn the size limit off on an internet-facing port.
export const SMTP_MAX_SIZE = z.coerce
  .number("WTT_SMTP_MAX_SIZE must be a number of bytes")
  .int()
  .positive()
  .parse(process.env.WTT_SMTP_MAX_SIZE || 10 * 1024 * 1024);
