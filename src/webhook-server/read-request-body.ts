import "@/server-only";
import type http from "node:http";
import type { NextFunction, Request, Response } from "express";
import { decodeContentEncoding } from "@/util/decode-body";
import { fromObject } from "@/util/kv-list";
import { MAX_BODY_SIZE } from "@/config";

/** Applies to the body as sent and to the decoded body (WTT_MAX_BODY_SIZE). */
export const MAX_REQUEST_BODY_SIZE = MAX_BODY_SIZE;

export interface RequestBody {
  /** Decoded, if it had a Content-Encoding that could be undone. */
  decoded: Buffer;
  /** The body as sent, only when `decoded` is it decoded. */
  encoded: Buffer | null;
}

const requestBodies = new WeakMap<object, RequestBody>();

/** The body readRequestBody read, or undefined if the request had none. */
export function getRequestBody(req: object): RequestBody | undefined {
  return requestBodies.get(req);
}

/** An error Express's default handler answers with `status`. */
class RequestBodyError extends Error {
  readonly status: number;
  readonly expose = true;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

// Same test as type-is, which body-parser used.
function hasBody(req: http.IncomingMessage): boolean {
  return (
    req.headers["transfer-encoding"] !== undefined ||
    !Number.isNaN(Number(req.headers["content-length"] ?? NaN))
  );
}

function decodeRequestBody(req: Request, body: Buffer): RequestBody {
  // AIDEV-NOTE: All headers as received, including ones EXCLUDE_HEADERS hides
  // from the log, since they still describe the body.
  const headers = fromObject(req.headers as Record<string, string | string[]>);
  const result = decodeContentEncoding(body, headers, MAX_REQUEST_BODY_SIZE);
  if (result.kind === "too-large") {
    throw new RequestBodyError(413, "Decoded request body too large");
  }
  // An unknown encoding or corrupt data is kept as sent, as forward() does.
  return result.kind === "decoded"
    ? { decoded: result.body, encoded: body }
    : { decoded: body, encoded: null };
}

/**
 * Reads the whole request body and undoes its Content-Encoding (gzip, deflate,
 * br, zstd). `req.body` is set to the decoded body, and getRequestBody() also
 * returns the bytes as sent.
 */
// AIDEV-NOTE: Replaces body-parser's raw(), which decoded only gzip and
// deflate (answering 415 for br and zstd) and threw the sent bytes away.
export function readRequestBody(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!hasBody(req)) {
    next();
    return;
  }
  if (Number(req.headers["content-length"]) > MAX_REQUEST_BODY_SIZE) {
    // Drain it, so the connection can still carry the error response.
    req.resume();
    next(new RequestBodyError(413, "Request body too large"));
    return;
  }

  const chunks: Buffer[] = [];
  let size = 0;
  let settled = false;
  const settle = (error?: Error) => {
    if (settled) return;
    settled = true;
    req.off("data", onData);
    req.off("end", onEnd);
    req.off("error", onError);
    req.off("aborted", onAborted);
    // A later stream error has nothing left to fail, but must not go unhandled.
    req.on("error", () => {});
    if (error) {
      // Discard the rest, so the error response can still go out.
      req.resume();
      next(error);
      return;
    }
    try {
      const body = decodeRequestBody(req, Buffer.concat(chunks));
      requestBodies.set(req, body);
      req.body = body.decoded;
      next();
    } catch (decodeError) {
      next(decodeError);
    }
  };

  const onData = (chunk: Buffer) => {
    size += chunk.length;
    if (size > MAX_REQUEST_BODY_SIZE) {
      settle(new RequestBodyError(413, "Request body too large"));
      return;
    }
    chunks.push(chunk);
  };
  const onEnd = () => settle();
  const onError = (error: Error) =>
    settle(new RequestBodyError(400, error.message));
  const onAborted = () => settle(new RequestBodyError(400, "Request aborted"));

  req.on("data", onData);
  req.on("end", onEnd);
  req.on("error", onError);
  req.on("aborted", onAborted);
}
