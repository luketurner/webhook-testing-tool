import "@/server-only";
import {
  brotliDecompressSync,
  gunzipSync,
  inflateRawSync,
  inflateSync,
  zstdDecompressSync,
  type InputType,
  type ZlibOptions,
} from "node:zlib";
import type { KVList } from "@/util/kv-list";

// Far above any body WTT accepts, but small enough that a decompression bomb
// can't exhaust memory.
export const MAX_DECOMPRESSED_SIZE = 10 * 1024 * 1024;

// Each layer is decoded synchronously with its own size cap, so an unbounded
// list of them would stall the event loop.
export const MAX_ENCODING_LAYERS = 3;

/** Whether decompressing failed only because of the size cap. */
export function isTooLargeError(error: unknown): boolean {
  return (error as NodeJS.ErrnoException).code === "ERR_BUFFER_TOO_LARGE";
}

// "deflate" means zlib-wrapped, but some servers send a raw deflate stream.
function inflateEither(data: InputType, options: ZlibOptions): Buffer {
  try {
    return inflateSync(data, options);
  } catch (error) {
    if (isTooLargeError(error)) throw error;
    return inflateRawSync(data, options);
  }
}

const DECODERS = new Map<
  string,
  (data: Buffer, options: { maxOutputLength: number }) => Buffer
>([
  ["gzip", gunzipSync],
  ["x-gzip", gunzipSync],
  ["deflate", inflateEither],
  ["br", brotliDecompressSync],
  ["zstd", zstdDecompressSync],
]);

export type DecodeResult =
  /** No Content-Encoding, or only "identity". */
  | { kind: "identity" }
  | { kind: "decoded"; body: Buffer }
  /** An unknown encoding, corrupt data or too many layers. */
  | { kind: "undecodable" }
  /** The decoded body would be larger than the size cap. */
  | { kind: "too-large" };

/** The Content-Encoding values, in the order they were applied. */
export function contentEncodings(headers: KVList<string>): string[] {
  return headers
    .filter(([key]) => key.toLowerCase() === "content-encoding")
    .flatMap(([, value]) => value.split(","))
    .map((encoding) => encoding.trim().toLowerCase())
    .filter((encoding) => encoding && encoding !== "identity");
}

export interface DecodeOptions {
  /** Require "deflate" data to be zlib-wrapped, with no raw deflate fallback. */
  strictDeflate?: boolean;
}

/** Undoes the Content-Encoding the headers describe. */
export function decodeContentEncoding(
  body: Buffer,
  headers: KVList<string>,
  maxOutputLength: number = MAX_DECOMPRESSED_SIZE,
  { strictDeflate = false }: DecodeOptions = {},
): DecodeResult {
  // Undone from the last one applied.
  const encodings = contentEncodings(headers).reverse();
  if (encodings.length === 0) return { kind: "identity" };
  if (encodings.length > MAX_ENCODING_LAYERS) return { kind: "undecodable" };

  let decoded = body;
  for (const encoding of encodings) {
    const decode =
      strictDeflate && encoding === "deflate"
        ? inflateSync
        : DECODERS.get(encoding);
    if (!decode) return { kind: "undecodable" };
    try {
      decoded = decode(decoded, { maxOutputLength });
    } catch (error) {
      return isTooLargeError(error)
        ? { kind: "too-large" }
        : { kind: "undecodable" };
    }
  }
  return { kind: "decoded", body: decoded };
}

/**
 * Undoes a body's Content-Encoding, for the request log. Returns the body as
 * it is if it can't be decoded, would exceed MAX_DECOMPRESSED_SIZE or has
 * more than MAX_ENCODING_LAYERS encodings.
 */
export function decodeBody(body: Buffer, headers: KVList<string>): Buffer {
  const result = decodeContentEncoding(body, headers);
  return result.kind === "decoded" ? result.body : body;
}

export interface LoggedBody {
  /** The body with its Content-Encoding undone, or as sent if that failed. */
  decoded: Buffer;
  /** The body as sent, only when it was decoded. */
  encoded: Buffer | null;
}

// AIDEV-NOTE: The one rule for every path that logs a body: store it decoded,
// plus the bytes as sent when (and only when) there was an encoding to undo.
/** Splits a body into what the request log stores. */
export function toLoggedBody(
  body: Buffer,
  headers: KVList<string>,
): LoggedBody {
  const result = decodeContentEncoding(body, headers);
  return result.kind === "decoded"
    ? { decoded: result.body, encoded: body }
    : { decoded: body, encoded: null };
}
