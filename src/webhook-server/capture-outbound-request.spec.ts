import { describe, test, expect, afterAll } from "bun:test";
import { captureOutboundRequest } from "./capture-outbound-request";
import { getRequestEvent } from "@/request-events/model";
import type { HandlerRequest } from "./schema";
import { gzipSync } from "node:zlib";
import { parseBase64 } from "@/util/base64";

describe("captureOutboundRequest", () => {
  const server = Bun.serve({
    port: 0,
    fetch: () =>
      new Response("pong", { status: 201, headers: { "x-echo": "1" } }),
  });
  afterAll(() => server.stop(true));

  test("creates a complete outbound event with the response", async () => {
    const request: HandlerRequest = {
      method: "POST",
      url: `http://localhost:${server.port}/target`,
      external: true,
      headers: [["x-test", "abc"]],
      query: [["q", "1"]],
      body: Buffer.from("hello").toString("base64"),
    };
    const { event, response, body } = await captureOutboundRequest(request);

    expect(response).not.toBeNull();
    expect(response!.status).toBe(201);
    expect(Buffer.from(body!, "base64").toString()).toBe("pong");

    const stored = getRequestEvent(event.id);
    expect(stored.type).toBe("outbound");
    expect(stored.status).toBe("complete");
    expect(stored.request_method).toBe("POST");
    expect(stored.request_url).toBe(`http://localhost:${server.port}/target`);
    expect(stored.response_status).toBe(201);
    expect(stored.response_headers).toEqual(
      expect.arrayContaining([["x-echo", "1"]]),
    );
    expect(Buffer.from(stored.response_body!, "base64").toString()).toBe(
      "pong",
    );
  });

  test("records a failed request as an error event", async () => {
    const request: HandlerRequest = {
      method: "GET",
      url: "http://localhost:9/unreachable", // discard port: nothing listens
      external: true,
      headers: [],
      query: [],
      body: null,
    };
    const { event, response, body } = await captureOutboundRequest(request);

    expect(response).toBeNull();
    expect(body).toBeNull();

    const stored = getRequestEvent(event.id);
    expect(stored.type).toBe("outbound");
    expect(stored.status).toBe("error");
    expect(stored.response_status ?? null).toBeNull();
  });

  describe("compressed bodies", () => {
    const text = "compressed pong ".repeat(20);
    let acceptEncoding: string | null = null;
    const gzipServer = Bun.serve({
      port: 0,
      fetch: (req) => {
        acceptEncoding = req.headers.get("accept-encoding");
        return new Response(gzipSync(text), {
          headers: { "content-encoding": "gzip" },
        });
      },
    });
    afterAll(() => gzipServer.stop(true));

    const request = (
      headers: [string, string][] = [],
      body: string | null = null,
    ): HandlerRequest => ({
      method: body ? "POST" : "GET",
      url: `http://localhost:${gzipServer.port}/gzip`,
      external: true,
      headers,
      query: [],
      body,
    });

    test("keeps the response body both decoded and as sent", async () => {
      const { event, body } = await captureOutboundRequest(request());
      // Callers still get the decoded body.
      expect(Buffer.from(body!, "base64").toString()).toBe(text);
      expect(acceptEncoding).toBe("gzip, deflate, br, zstd");

      const stored = getRequestEvent(event.id);
      expect(Buffer.from(stored.response_body!, "base64").toString()).toBe(
        text,
      );
      expect(stored.response_body_encoded).toBe(
        parseBase64(gzipSync(text).toString("base64")),
      );
      // The request records only the headers that were asked for.
      expect(stored.request_headers).toEqual([]);
    });

    test("sends the request's own Accept-Encoding", async () => {
      await captureOutboundRequest(request([["accept-encoding", "gzip"]]));
      expect(acceptEncoding).toBe("gzip");
    });

    test("keeps a compressed request body both decoded and as sent", async () => {
      const sent = parseBase64(gzipSync("request text").toString("base64"));
      const { event } = await captureOutboundRequest(
        request([["content-encoding", "gzip"]], sent),
      );
      const stored = getRequestEvent(event.id);
      expect(Buffer.from(stored.request_body!, "base64").toString()).toBe(
        "request text",
      );
      expect(stored.request_body_encoded).toBe(sent);
    });
  });
});
