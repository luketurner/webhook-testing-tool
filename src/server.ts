import "@/server-only";

// AIDEV-NOTE: CLI mode detection - critical for database admin CLI feature
// This MUST run before any server imports that start servers
// If process.argv has commands (length > 2), route to CLI handler and exit
// Otherwise, continue with normal server startup (default behavior)
const args = process.argv.slice(2); // Skip 'bun' and 'src/server.ts'

if (args.length > 0) {
  // CLI mode detected - import and run CLI command handler
  const { runCliCommand } = await import("@/cli-admin");
  await runCliCommand(args);
  process.exit(0); // Exit after CLI command completes (don't start servers)
}

// Normal server mode continues below (no args provided)

import {
  DB_FILE,
  ADMIN_PORT,
  WEBHOOK_PORT,
  SSL_CERT_PATH,
  WEBHOOK_SSL_ENABLED,
  SSL_KEY_PATH,
  WEBHOOK_SSL_PORT,
  ACME_ENABLED,
  TCP_PORT,
  DASHBOARD_SSL_ENABLED,
  WEBHOOK_H2_ENABLED,
  WEBHOOK_MTLS_ENABLED,
  WEBHOOK_MTLS_CA_PATH,
  SMTP_ENABLED,
  SMTP_PORT,
  SMTP_DOMAINS,
  SMTP_MAX_SIZE,
} from "@/config";
import { startDashboardServer } from "./dashboard/server";
import { migrateDb } from "./db";
import { startWebhookServer } from "./webhook-server";
import {
  createRenewAndRotate,
  type RotatableListener,
} from "./webhook-server/renew-and-rotate";
import { rotateTlsCertificate } from "./webhook-server/rotate-tls-certificate";
import { initializeAdminUser } from "./auth/init-user";
import { startTcpServer } from "./tcp-server";
import { rotateSmtpCertificate, startSmtpServer } from "./smtp-server";
import { resolveSmtpCredentials } from "./smtp-server/tls-credentials";
import { acmeManager } from "@/acme-manager";
import { assertGeneratedSelfSignedCert } from "./util/generate-cert";
import { loadMtlsCa } from "./webhook-server/mtls-ca";
import { logUnhandledRejections } from "./util/unhandled-rejections";

// Handler code can leave a promise un-awaited. Without this, one that rejects
// would stop the whole process.
logUnhandledRejections();

for (const name of ["WTT_WEBHOOK_H2_PORT", "WTT_PUBLIC_WEBHOOK_H2_PORT"]) {
  if (process.env[name]) {
    console.warn(
      `${name} is ignored: the separate HTTP/2 port was removed; HTTP/2 is served on WTT_WEBHOOK_SSL_PORT.`,
    );
  }
}

// Load the mTLS CA before anything starts, so a bad path fails startup with a
// clear error instead of quietly running without it.
const mtlsCa =
  WEBHOOK_MTLS_ENABLED && WEBHOOK_MTLS_CA_PATH
    ? loadMtlsCa(WEBHOOK_MTLS_CA_PATH)
    : undefined;
if (WEBHOOK_MTLS_CA_PATH && !WEBHOOK_MTLS_ENABLED) {
  console.warn(
    "WTT_WEBHOOK_MTLS_CA_PATH is ignored because WTT_WEBHOOK_MTLS_ENABLED is not true.",
  );
}
if (WEBHOOK_MTLS_ENABLED && !WEBHOOK_SSL_ENABLED && !WEBHOOK_H2_ENABLED) {
  console.warn(
    "WTT_WEBHOOK_MTLS_ENABLED has no effect: enable the HTTPS listener with WTT_WEBHOOK_SSL_ENABLED or WTT_WEBHOOK_H2_ENABLED.",
  );
}

console.log(`Using database: ${DB_FILE}`);
await migrateDb();

// Initialize admin user after database migration
await initializeAdminUser();

// generate a self-signed cert if necessary
if (
  ((WEBHOOK_SSL_ENABLED || WEBHOOK_H2_ENABLED) && !ACME_ENABLED) ||
  DASHBOARD_SSL_ENABLED
) {
  await assertGeneratedSelfSignedCert(SSL_CERT_PATH, SSL_KEY_PATH);
}

await startDashboardServer();
console.log(`Admin server listening on port ${ADMIN_PORT}`);

const webhookServer = await startWebhookServer({
  port: WEBHOOK_PORT,
  ssl: {
    enabled: WEBHOOK_SSL_ENABLED,
    certPath: SSL_CERT_PATH,
    keyPath: SSL_KEY_PATH,
    port: WEBHOOK_SSL_PORT,
  },
  http2: {
    enabled: WEBHOOK_H2_ENABLED,
  },
  mtls: {
    enabled: WEBHOOK_MTLS_ENABLED,
    ca: mtlsCa,
  },
});

// TLS listeners that a renewed ACME certificate has to reach
const rotatableListeners: RotatableListener[] = [];
const { httpsServer } = webhookServer;
if (httpsServer) {
  rotatableListeners.push({
    name: "HTTPS",
    rotate: (credentials) => rotateTlsCertificate(httpsServer, credentials),
  });
}

// Start SMTP server -- use globalThis so we can clean up after hot reloads
globalThis._wtt_smtp_server?.close();
globalThis._wtt_smtp_server = undefined;
if (SMTP_ENABLED) {
  const credentials = resolveSmtpCredentials(webhookServer.credentials, {
    certPath: SSL_CERT_PATH,
    keyPath: SSL_KEY_PATH,
  });
  const smtpServer = await startSmtpServer({
    port: SMTP_PORT,
    maxSize: SMTP_MAX_SIZE,
    domains: SMTP_DOMAINS,
    credentials,
  });
  globalThis._wtt_smtp_server = smtpServer;
  if (credentials) {
    rotatableListeners.push({
      name: "SMTP",
      rotate: (renewed) => rotateSmtpCertificate(smtpServer, renewed),
    });
  }
}

// Schedule certificate renewal checks if ACME is enabled. The HTTPS listener
// (which also serves HTTP/2 when enabled) starts when either flag is on.
if (ACME_ENABLED && (WEBHOOK_SSL_ENABLED || WEBHOOK_H2_ENABLED)) {
  console.log("Starting ACME certificate renewal scheduler");

  // Renew the ACME certificate if it is close to expiry, then swap the renewed
  // certificate onto the live TLS listeners in place (retrying on failure).
  const renewAndRotate = createRenewAndRotate(
    {
      renewIfNeeded: () => acmeManager.renewIfNeeded(),
      // renewIfNeeded() has already written the new certificate to disk;
      // this load returns it without another ACME round-trip.
      loadCredentials: async () => {
        const certInfo = await acmeManager.obtainCertificate();
        return { key: certInfo.privateKey, cert: certInfo.certificate };
      },
    },
    rotatableListeners,
  );

  // Check for certificate renewal every 24 hours
  setInterval(
    async () => {
      try {
        await renewAndRotate();
      } catch (error) {
        console.error("Certificate renewal check failed:", error);
      }
    },
    24 * 60 * 60 * 1000,
  );

  // Also check shortly after startup
  setTimeout(async () => {
    try {
      await renewAndRotate();
    } catch (error) {
      console.error("Initial certificate renewal check failed:", error);
    }
  }, 60 * 1000); // Check after 1 minute to allow server to fully start
}

// Start TCP server -- use globalThis so we can clean up after hot reloads
if (globalThis._wtt_tcp_server) {
  globalThis._wtt_tcp_server.stop(true);
}
globalThis._wtt_tcp_server = startTcpServer(TCP_PORT);
