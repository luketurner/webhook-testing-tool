import "@/server-only";
import { gzipSync } from "bun";
import { collectEsToolkitTypes } from "./es-toolkit.macro" with { type: "macro" };

const types: string = collectEsToolkitTypes();
let gzippedTypes: Uint8Array<ArrayBuffer> | undefined;

export const handlerRuntimeController = {
  // Type definitions for the handler editors, as { [path]: content }
  "/api/handler-runtime/es-toolkit-types": {
    GET: (req: Request) => {
      const headers = {
        "Content-Type": "application/json",
        Vary: "Accept-Encoding",
      };
      if (!req.headers.get("Accept-Encoding")?.includes("gzip")) {
        return new Response(types, { headers });
      }
      gzippedTypes ??= gzipSync(types);
      return new Response(gzippedTypes, {
        headers: { ...headers, "Content-Encoding": "gzip" },
      });
    },
  },
};
