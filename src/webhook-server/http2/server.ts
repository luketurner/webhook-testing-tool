import "@/server-only";
import http2, {
  type Http2SecureServer,
  type Http2ServerRequest,
  type Http2ServerResponse,
} from "node:http2";
import type { IncomingMessage, ServerResponse } from "node:http";
import { handleHttp2Stream } from "./stream-handler";
import { setClientCa, type TlsCredentials } from "../rotate-tls-certificate";
import { toTlsServerOptions, type MtlsOptions } from "../mtls-options";

export type Http1RequestHandler = (
  req: IncomingMessage,
  res: ServerResponse,
) => void;

// AIDEV-NOTE: The compat layer pushes DATA into the Http2ServerRequest and may
// pause the stream once its buffer fills (~16 KB). Nothing reads it, so drain
// it; otherwise large h2 bodies never reach 'end' in handleHttp2Stream.
// Resuming only keeps data flowing; the stream handler's own 'data' listeners
// still see every chunk. Needed from both 'request' and 'checkExpectation'
// because the compat layer emits only one of them per stream.
function drainHttp2Request(req: Http2ServerRequest): void {
  req.resume();
}

/**
 * Builds (but does not start) a TLS server that serves HTTP/1.1 and HTTP/2 on
 * the same port. ALPN picks the protocol per connection: HTTP/2 sessions are
 * handled by `handleHttp2Stream`, and HTTP/1.x requests go to `http1Handler`
 * (the Express app).
 */
export function createCombinedTlsServer(
  credentials: TlsCredentials,
  http1Handler: Http1RequestHandler,
  mtls?: MtlsOptions,
): Http2SecureServer {
  // AIDEV-NOTE: `allowHTTP1: true` makes the server advertise both `h2` and
  // `http/1.1` via ALPN (and accept clients that offer no ALPN at all). Older
  // versions of this code kept HTTP/2 on its own port because of
  // https://github.com/oven-sh/bun/issues/26721; that no longer reproduces on
  // Bun 1.4.x / 1.5.x (covered by shared-tls-port.spec.ts).
  const server = http2.createSecureServer({
    ...toTlsServerOptions(credentials, mtls),
    allowHTTP1: true,
  });
  if (mtls?.enabled && mtls.ca) setClientCa(server, mtls.ca);

  const clientCertRequested = !!mtls?.enabled;
  server.on("stream", (stream, headers, flags) =>
    handleHttp2Stream(stream, headers, flags, { clientCertRequested }),
  );

  // AIDEV-NOTE: Bun emits BOTH 'stream' and 'request' for a single HTTP/2
  // request. The stream handler owns HTTP/2, so the 'request' listener must
  // ignore h2 requests; otherwise it would race the stream handler, respond
  // twice, and trigger ERR_HTTP2_INVALID_STREAM. With allowHTTP1, HTTP/1.x
  // requests arrive as plain http.IncomingMessage / http.ServerResponse.
  server.on(
    "request",
    (
      req: Http2ServerRequest | IncomingMessage,
      res: Http2ServerResponse | ServerResponse,
    ) => {
      if (req.httpVersion === "2.0") {
        drainHttp2Request(req as Http2ServerRequest);
        return;
      }
      http1Handler(req as IncomingMessage, res as ServerResponse);
    },
  );

  // AIDEV-NOTE: Having a 'request' listener enables the http2 compat layer for
  // every stream. For an `Expect` header other than `100-continue` it replies
  // 417 and ends the stream itself before 'request', unless a
  // 'checkExpectation' listener exists (in which case that listener is called
  // instead and owns the response). Registering one lets the stream handler
  // answer h2 requests normally, rather than hitting ERR_HTTP2_HEADERS_SENT on
  // an already-answered stream. HTTP/1.x keeps Node's default: 417 and end.
  server.on(
    "checkExpectation",
    (
      req: Http2ServerRequest | IncomingMessage,
      res: Http2ServerResponse | ServerResponse,
    ) => {
      if (req.httpVersion === "2.0") {
        drainHttp2Request(req as Http2ServerRequest);
        return;
      }
      res.writeHead(417);
      res.end();
    },
  );

  server.on("error", (err) => console.error("TLS webhook server error:", err));

  return server;
}
