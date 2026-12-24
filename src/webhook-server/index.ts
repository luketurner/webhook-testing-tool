/**
 * Implementation of the Web server that receives arbitrary HTTP requests, runs a Handler chain for the requests, and returns a response.
 * The execution of each request is tracked as a RequestEvent.
 * This file supports both HTTP and HTTPS connections with TLS info capture.
 */
import "@/server-only";
import express from "express";
import morgan from "morgan";
import bodyParser from "body-parser";
import https from "https";
import http from "http";
import fs from "fs";
import { EXCLUDE_HEADER_MAP } from "@/config";
import { fromObject } from "@/util/kv-list";
import type { HttpMethod } from "@/util/http";
import { fromBufferLike } from "@/util/base64";
import { acmeManager } from "@/acme-manager";
import { ACME_ENABLED } from "@/config";
import { createAcmeChallengeHandler } from "./acme-challenge";
import { groupHeaderValues } from "./header-values";
import { extractClientCertChain, extractTlsInfo } from "./tls-info";
import {
  processRequestSafely,
  EMPTY_SENT,
  type NormalizedRequest,
  type Responder,
  type SentResponse,
} from "./process-request";
import type { Http2SecureServer } from "node:http2";
import { createCombinedTlsServer } from "./http2/server";
import { setClientCa, type TlsCredentials } from "./rotate-tls-certificate";
import { toTlsServerOptions, type MtlsOptions } from "./mtls-options";

// NOTE: Express is used for the webhook server instead of Bun.serve() because we want to
// be able to inspect the final HTTP response sent to the client (including content-length, etc.)
// which isn't possible with Bun.serve().
const app = express();

app.use(morgan("combined"));
app.use(bodyParser.raw({ type: (_req) => true }));

// Handle ACME HTTP-01 challenges
if (ACME_ENABLED) {
  app.get(
    "/.well-known/acme-challenge/:token",
    createAcmeChallengeHandler((token) =>
      acmeManager.getChallengeResponse(token),
    ),
  );
}

// AIDEV-NOTE: The Express app is shared by the cleartext and TLS listeners, so
// requests arriving on an mTLS listener are tagged here to tell
// extractTlsInfo that a client certificate was requested.
const clientCertRequests = new WeakSet<object>();

function mtlsRequestHandler(
  req: http.IncomingMessage,
  res: http.ServerResponse,
): void {
  clientCertRequests.add(req);
  app(req, res);
}

function normalizeExpressRequest(req: express.Request): NormalizedRequest {
  const clientCertRequested = clientCertRequests.has(req);
  const headers = { ...req.headers };
  for (const header of Object.keys(headers)) {
    if (EXCLUDE_HEADER_MAP[header]) delete headers[header];
  }

  // AIDEV-NOTE: Query parameters are extracted using URL and URLSearchParams APIs
  // which automatically handles decoding. The base URL doesn't matter since we only
  // care about the query string portion of req.originalUrl.
  const url = new URL(
    req.originalUrl,
    `http://${req.headers.host || "localhost"}`,
  );

  return {
    method: req.method as HttpMethod,
    url: url.pathname,
    headers: fromObject(headers as Record<string, string | string[]>),
    queryParams: [...url.searchParams.entries()],
    body: Buffer.isBuffer(req.body) ? fromBufferLike(req.body) : null,
    httpVersion: req.httpVersion,
    tlsInfo: extractTlsInfo(req.socket, { clientCertRequested }),
    http2Info: null,
    clientCertChain: clientCertRequested
      ? extractClientCertChain(req.socket)
      : null,
  };
}

function createExpressResponder(
  req: express.Request,
  res: express.Response,
): Responder {
  // intercept response write so we can log the response info actually sent
  // ref. https://stackoverflow.com/a/50161321
  const oldWrite = res.write;
  const oldEnd = res.end;
  const chunks: Buffer[] = [];
  let onSent: ((sent: SentResponse) => void) | null = null;

  res.write = (...restArgs) => {
    chunks.push(Buffer.from(restArgs[0]));
    return oldWrite.apply(res, restArgs);
  };

  res.end = (...restArgs) => {
    if (restArgs[0]) {
      chunks.push(Buffer.from(restArgs[0]));
    }
    const body = Buffer.concat(chunks);
    const result = oldEnd.apply(res, restArgs);

    onSent?.({
      status: res.statusCode,
      // Express leaves statusMessage as "" for some codes; the schema requires min(1) or null.
      statusMessage: res.statusMessage || null,
      headers: fromObject(
        res.getHeaders() as Record<string, string | string[]>,
      ),
      body: body.length > 0 ? body : null,
    });
    return result;
  };

  return {
    send(outcome) {
      return new Promise<SentResponse>((resolve) => {
        if (res.headersSent) {
          resolve(EMPTY_SENT);
          return;
        }

        // AIDEV-NOTE: Destroy the socket without sending any response.
        if (outcome.kind === "abort") {
          req.socket.destroy();
          resolve(EMPTY_SENT);
          return;
        }

        // AIDEV-NOTE: Write raw data directly to the socket, bypassing HTTP.
        if (outcome.kind === "raw") {
          req.socket.write(outcome.data, "utf8");
          req.socket.end(() => resolve(EMPTY_SENT));
          return;
        }

        onSent = resolve;
        try {
          res.status(outcome.status);
          for (const [k, v] of groupHeaderValues(outcome.headers)) {
            res.set(k, v);
          }
          // res.send() would describe a proxied HEAD response's (empty) body:
          // it replaces Content-Length, or adds "Content-Length: 0" and an ETag.
          if (
            req.method === "HEAD" &&
            (res.get("content-length") || outcome.body?.length === 0)
          ) {
            res.end();
            return;
          }
          res.send(
            outcome.body === null ? { status: outcome.status } : outcome.body,
          );
        } catch (error) {
          // Headers that were already set would go out with the error response.
          for (const name of res.getHeaderNames()) res.removeHeader(name);
          res.sendDate = true; // Removing a Date header turns this off.
          throw error;
        }
      });
    },
  };
}

app.all("*", async (req: express.Request, res: express.Response) => {
  await processRequestSafely(
    () => normalizeExpressRequest(req),
    createExpressResponder(req, res),
  );
});

export interface WebhookServerOptions {
  port: number;
  ssl: {
    enabled: boolean;
    keyPath: string;
    certPath: string;
    port: number;
  };
  http2?: {
    // When enabled, the TLS listener on `ssl.port` also advertises h2 via ALPN
    // (and is started even if `ssl.enabled` is false).
    enabled: boolean;
  };
  // When enabled, the TLS listener asks clients for a certificate (mTLS).
  mtls?: MtlsOptions;
}

export interface WebhookServerResp {
  server: http.Server;
  httpsServer?: https.Server | Http2SecureServer;
  /** The certificate `httpsServer` was started with. */
  credentials?: TlsCredentials;
}

/**
 * Builds (but does not start) the webhook server's TLS listener: HTTPS, or
 * HTTP/1.1 + HTTP/2 on one port when `http2Enabled`.
 */
export function createTlsServer(
  credentials: TlsCredentials,
  http2Enabled: boolean,
  mtls?: MtlsOptions,
): https.Server | Http2SecureServer {
  const handler = mtls?.enabled ? mtlsRequestHandler : app;
  if (http2Enabled) return createCombinedTlsServer(credentials, handler, mtls);
  const server = https.createServer(
    toTlsServerOptions(credentials, mtls),
    handler,
  );
  if (mtls?.enabled && mtls.ca) setClientCa(server, mtls.ca);
  return server;
}

function listenTls(
  server: https.Server | Http2SecureServer,
  port: number,
  label: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    // AIDEV-NOTE: Bind errors (e.g. EADDRINUSE) are emitted asynchronously as
    // 'error' events, so they must reject here for callers' fallbacks to run.
    const onError = (err: Error) => {
      server.close();
      reject(err);
    };
    server.once("error", onError);
    server.listen(port, () => {
      server.off("error", onError);
      console.log(`${label} listening on port ${port}`);
      resolve();
    });
  });
}

export async function startWebhookServer({
  port,
  ssl,
  http2,
  mtls,
}: WebhookServerOptions): Promise<WebhookServerResp> {
  // Start HTTP server
  const server: http.Server = app.listen(port, () => {
    console.log(`HTTP webhook server listening on port ${port}`);
  });

  const http2Enabled = !!http2?.enabled;
  if (!ssl.enabled && !http2Enabled) {
    return { server };
  }

  const label = http2Enabled
    ? "HTTPS webhook server (HTTP/1.1 + HTTP/2)"
    : "HTTPS webhook server";

  try {
    let credentials: TlsCredentials;

    if (ACME_ENABLED) {
      // Initialize ACME manager
      await acmeManager.initialize();

      // Obtain or load certificate
      const certInfo = await acmeManager.obtainCertificate();

      credentials = {
        key: certInfo.privateKey,
        cert: certInfo.certificate,
      };

      console.log(`Using ACME certificate (expires: ${certInfo.expiresAt})`);
    } else {
      // Use self-signed certificates
      credentials = {
        key: fs.readFileSync(ssl.keyPath),
        cert: fs.readFileSync(ssl.certPath),
      };

      console.log("Using self-signed certificate");
    }

    const httpsServer = createTlsServer(credentials, http2Enabled, mtls);
    await listenTls(httpsServer, ssl.port, label);
    return { server, httpsServer, credentials };
  } catch (err) {
    console.error("Failed to start HTTPS server:", err);

    // Fall back to self-signed certificate if ACME fails
    if (ACME_ENABLED) {
      console.log("Falling back to self-signed certificate");
      try {
        const credentials: TlsCredentials = {
          key: fs.readFileSync(ssl.keyPath),
          cert: fs.readFileSync(ssl.certPath),
        };
        const httpsServer = createTlsServer(credentials, http2Enabled, mtls);
        await listenTls(
          httpsServer,
          ssl.port,
          `${label} (using fallback certificate)`,
        );
        return { server, httpsServer, credentials };
      } catch (fallbackErr) {
        console.error("Failed to use fallback certificate:", fallbackErr);
      }
    }

    console.log("Continuing with HTTP only");
    return { server };
  }
}
