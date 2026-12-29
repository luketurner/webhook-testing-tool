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

/** Whether decompressing failed only because of MAX_DECOMPRESSED_SIZE. */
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

/**
 * Undoes a response's Content-Encoding, for the request log. Returns the body
 * as it is if it can't be decoded, would exceed MAX_DECOMPRESSED_SIZE or has
 * more than MAX_ENCODING_LAYERS encodings.
 */
export function decodeResponseBody(
  body: Buffer,
  headers: KVList<string>,
): Buffer {
  // Listed in the order they were applied, so they are undone from the end.
  const encodings = headers
    .filter(([key]) => key.toLowerCase() === "content-encoding")
    .flatMap(([, value]) => value.split(","))
    .map((encoding) => encoding.trim().toLowerCase())
    .filter((encoding) => encoding && encoding !== "identity")
    .reverse();
  if (encodings.length > MAX_ENCODING_LAYERS) return body;

  let decoded = body;
  for (const encoding of encodings) {
    const decode = DECODERS.get(encoding);
    if (!decode) return body;
    try {
      decoded = decode(decoded, { maxOutputLength: MAX_DECOMPRESSED_SIZE });
    } catch {
      return body;
    }
  }
  return decoded;
}
