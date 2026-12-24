import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { withAuth } from "@/auth/middleware";
import { handlerRuntimeController } from "./controller";

const PATH = "/api/handler-runtime/es-toolkit-types";
let server: Bun.Server<undefined>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    routes: {
      ...handlerRuntimeController,
      // The dashboard server wraps every controller like this
      "/protected": withAuth(handlerRuntimeController[PATH].GET),
    },
  });
});
afterAll(() => {
  server.stop(true);
});

describe(`GET ${PATH}`, () => {
  test.each(["gzip", "identity"])(
    "returns the type definitions with Accept-Encoding: %s",
    async (encoding) => {
      const response = await fetch(new URL(PATH, server.url), {
        headers: { "Accept-Encoding": encoding },
      });
      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe("application/json");
      const files: Record<string, string> = await response.json();
      expect(files["dist/index.d.ts"]).toContain("./array/groupBy.js");
      expect(files["dist/array/groupBy.d.ts"]).toContain(
        "export declare function groupBy",
      );
    },
  );

  test("includes every file that the definitions import", async () => {
    const response = await fetch(new URL(PATH, server.url));
    const files: Record<string, string> = await response.json();
    const missing = Object.entries(files).flatMap(([path, content]) =>
      [...content.matchAll(/^(?:import|export) (?:.*from )?"(.+)\.js";$/gm)]
        .map(([, specifier]) => new URL(`${specifier}.d.ts`, `file:///${path}`))
        .filter(({ pathname }) => !(pathname.slice(1) in files)),
    );
    expect(missing).toEqual([]);
  });

  test("requires a session", async () => {
    const response = await fetch(new URL("/protected", server.url));
    expect(response.status).toBe(401);
  });
});
