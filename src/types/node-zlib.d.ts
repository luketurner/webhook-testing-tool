// Bun has zstd in node:zlib, but @types/node 20 doesn't declare it.
import type { InputType } from "node:zlib";

declare module "node:zlib" {
  function zstdCompressSync(data: InputType): Buffer;
  function zstdDecompressSync(
    data: InputType,
    options?: { maxOutputLength?: number },
  ): Buffer;
}
