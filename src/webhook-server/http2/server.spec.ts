import {
  clearRequestEvents,
  getAllRequestEvents,
  getRequestEventsPage,
} from "@/request-events/model";
import { TEST_SSL_PORT } from "@/test-config";
import { describe, expect, test } from "bun:test";
import http2 from "node:http2";
import { createHandler } from "@/handlers/model";
import { randomUUID } from "@/util/uuid";
import { parseBase64 } from "@/util/base64";
import { brotliCompressSync, gzipSync } from "node:zlib";

// AIDEV-NOTE: We use a raw node:http2 client rather than fetch() because Bun's
// fetch does not let us assert on HTTP/2-specific behavior (stream ids, pseudo-headers).
interface H2Result {
  status: number;
  body: string;
  headers: http2.IncomingHttpHeaders;
}

async function h2Request(
  path: string,
  options: {
    method?: string;
    body?: string | Buffer;
    headers?: Record<string, string>;
  } = {},
): Promise<H2Result> {
  const client = http2.connect(`https://localhost:${TEST_SSL_PORT}`, {
    rejectUnauthorized: false,
  });

  try {
    return await new Promise<H2Result>((resolve, reject) => {
      const req = client.request({
        ":method": options.method ?? "GET",
        ":path": path,
        ...options.headers,
      });

      let body = "";
      let status = 0;
      let headers: http2.IncomingHttpHeaders = {};

      req.on("response", (h) => {
        status = Number(h[":status"]);
        headers = h;
      });
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => resolve({ status, body, headers }));
      req.on("error", reject);

      if (options.body) req.end(options.body);
      else req.end();
    });
  } finally {
    client.close();
  }
}

describe("HTTP/2 webhook server", () => {
  test("GET request returns a response and is recorded", async () => {
    const result = await h2Request("/h2-get?a=1&b=two");
    expect(result.status).toBe(200);
    expect(JSON.parse(result.body)).toEqual({ status: 200 });

    const event = getAllRequestEvents().find(
      (e) => e.request_url === "/h2-get",
    );
    expect(event).toBeDefined();
    expect(event?.request_method).toBe("GET");
    expect(event?.request_query_params).toEqual([
      ["a", "1"],
      ["b", "two"],
    ]);
  });

  test("records methods outside HTTP_METHODS; only * handlers run for them", async () => {
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "any method",
      method: "*",
      path: "/h2-other-method",
      code: `resp.headers.push(["x-star", req.method]);`,
      order: 0,
    });
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "GET only",
      method: "GET",
      path: "/h2-other-method",
      code: `resp.headers.push(["x-get", "ran"]);`,
      order: 1,
    });

    for (const method of ["PROPFIND", "FOO-BAR", "get", "CONSTRUCTOR"]) {
      const result = await h2Request("/h2-other-method", { method });
      expect(result.status).toBe(200);
      expect(result.headers["x-star"]).toBe(method);
      expect(result.headers["x-get"]).toBeUndefined();
    }

    const page = getRequestEventsPage({ limit: 50 });
    const methods = page.events
      .filter((e) => e.request_url === "/h2-other-method")
      .map((e) => e.request_method)
      .sort();
    expect(methods).toEqual(["CONSTRUCTOR", "FOO-BAR", "PROPFIND", "get"]);
  });

  test("records and handles the whole of a path starting with //", async () => {
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "echo path",
      method: "*",
      path: "/",
      code: `resp.body = req.url;`,
      order: 0,
    });
    const result = await h2Request("//realms/x?q=1");
    expect(result.body).toBe("//realms/x");
    expect(getAllRequestEvents()[0]).toMatchObject({
      request_url: "//realms/x",
      request_query_params: [["q", "1"]],
    });
  });

  test("POST request body is captured", async () => {
    const result = await h2Request("/h2-post", {
      method: "POST",
      body: "hello-body",
    });
    expect(result.status).toBe(200);

    const event = getAllRequestEvents().find(
      (e) => e.request_url === "/h2-post",
    );
    expect(event).toBeDefined();
    expect(Buffer.from(event!.request_body!, "base64").toString()).toBe(
      "hello-body",
    );
  });

  test("records http_version 2.0", async () => {
    await h2Request("/h2-version");
    const event = getAllRequestEvents().find(
      (e) => e.request_url === "/h2-version",
    );
    expect(event?.http_version).toBe("2.0");
  });

  test("captures http2_info with stream id, alpn, settings and frame flags", async () => {
    await h2Request("/h2-info");
    const event = getAllRequestEvents().find(
      (e) => e.request_url === "/h2-info",
    );

    const info = event?.http2_info;
    expect(info).toBeDefined();
    expect(info?.alpn_protocol).toBe("h2");
    expect(info?.stream_id).toBeGreaterThan(0);
    expect(typeof info?.weight).toBe("number");
    // A GET with no body sets END_STREAM on the HEADERS frame.
    expect(info?.headers_frame_flags).toEqual({
      end_stream: true,
      end_headers: true,
    });
    expect(info?.local_settings.maxConcurrentStreams).toBeGreaterThan(0);
    expect(info?.remote_settings.initialWindowSize).toBeGreaterThan(0);
  });

  test("captures pseudo-headers and strips them from request_headers", async () => {
    await h2Request("/h2-pseudo", { method: "POST", body: "x" });
    const event = getAllRequestEvents().find(
      (e) => e.request_url === "/h2-pseudo",
    );

    const pseudo = event?.http2_info?.pseudo_headers ?? [];
    expect(pseudo).toContainEqual([":method", "POST"]);
    expect(pseudo).toContainEqual([":scheme", "https"]);
    expect(pseudo.find(([k]) => k === ":path")?.[1]).toBe("/h2-pseudo");

    const headerNames = (event?.request_headers ?? []).map(([k]) => k);
    expect(headerNames.some((k) => k.startsWith(":"))).toBe(false);
  });

  test("captures TLS info on the HTTP/2 path", async () => {
    await h2Request("/h2-tls");
    const event = getAllRequestEvents().find(
      (e) => e.request_url === "/h2-tls",
    );

    expect(event?.tls_info).toBeDefined();
    expect(event?.tls_info).not.toBeNull();
    expect(event?.tls_info?.protocol).toMatch(/^TLSv1/);
    expect(event?.tls_info?.cipher?.name).toBeTruthy();
  });

  test("runs the handler chain and returns its response", async () => {
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "h2 handler",
      method: "GET",
      path: "/h2-handler",
      code: `resp.status = 201; resp.body = { ok: true };`,
      order: 0,
    });

    const result = await h2Request("/h2-handler");
    expect(result.status).toBe(201);
    expect(JSON.parse(result.body)).toEqual({ ok: true });

    const event = getAllRequestEvents().find(
      (e) => e.request_url === "/h2-handler",
    );
    expect(event?.response_status).toBe(201);
  });

  test("response_status_message is null because HTTP/2 has no reason phrase", async () => {
    await h2Request("/h2-no-reason");
    const event = getAllRequestEvents().find(
      (e) => e.request_url === "/h2-no-reason",
    );
    expect(event?.status).toBe("complete");
    expect(event?.response_status).toBe(200);
    expect(event?.response_status_message ?? null).toBeNull();
  });

  test("strips connection-specific response headers set by a handler", async () => {
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "forbidden headers",
      method: "GET",
      path: "/h2-forbidden",
      code: `
        resp.headers.push(["connection", "keep-alive"]);
        resp.headers.push(["transfer-encoding", "chunked"]);
        resp.headers.push(["x-kept", "yes"]);
        resp.body = "ok";
      `,
      order: 0,
    });

    const result = await h2Request("/h2-forbidden");
    expect(result.status).toBe(200);
    expect(result.headers["x-kept"]).toBe("yes");
    expect(result.headers["connection"]).toBeUndefined();
    expect(result.headers["transfer-encoding"]).toBeUndefined();

    const event = getAllRequestEvents().find(
      (e) => e.request_url === "/h2-forbidden",
    );
    const names = (event?.response_headers ?? []).map(([k]) => k.toLowerCase());
    expect(names).not.toContain("connection");
    expect(names).toContain("x-kept");
  });

  test("response header names set by a handler arrive lowercased on the wire", async () => {
    // AIDEV-NOTE: HTTP/2 field names are lowercase on the wire (RFC 9113 8.1.2).
    // Verified on Bun 1.3.14 and Node v24: nghttp2 lowercases them for us, so the
    // adapter deliberately does NOT call toLowerCase() before stream.respond().
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "mixed case header",
      method: "GET",
      path: "/h2-header-case",
      code: `resp.headers.push(["X-Mixed-Case", "yes"]); resp.body = "ok";`,
      order: 0,
    });

    const result = await h2Request("/h2-header-case");
    expect(result.status).toBe(200);
    expect(result.headers["x-mixed-case"]).toBe("yes");
  });
});

describe("HTTP/2 abort and raw-socket handling", () => {
  test("AbortSocketError resets the stream and records a null response", async () => {
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "abort",
      method: "GET",
      path: "/h2-abort",
      code: `throw new AbortSocketError("nope");`,
      order: 0,
    });

    // AIDEV-NOTE: A stream reset sent BEFORE any HEADERS frame does not reject on
    // the client. Verified on both Bun 1.3.14 and Node v24: the request stream just
    // emits 'end' with no `:status` and an empty body. The runtimes differ only in
    // `rstCode` (Node reports 8 = NGHTTP2_CANCEL; Bun leaves it 0), so the reset
    // *reason* is not portably assertable. Assert the portable observable instead:
    // no response status was ever received.
    const result = await h2Request("/h2-abort");
    expect(result.status).toBe(0);
    expect(result.body).toBe("");

    // Give the server a tick to persist the completed event.
    await new Promise((r) => setTimeout(r, 100));

    const event = getAllRequestEvents().find(
      (e) => e.request_url === "/h2-abort",
    );
    expect(event).toBeDefined();
    expect(event?.status).toBe("complete");
    expect(event?.response_status ?? null).toBeNull();
    expect(event?.response_body ?? null).toBeNull();
  });

  test("resp.socket raw writes are unsupported over HTTP/2 and reset the stream", async () => {
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "raw socket",
      method: "GET",
      path: "/h2-raw",
      code: `resp.socket = "HTTP/1.1 200 OK\\r\\n\\r\\nraw";`,
      order: 0,
    });

    // AIDEV-NOTE: The server resets with NGHTTP2_INTERNAL_ERROR before any
    // HEADERS frame. Bun <= 1.4 ends the client stream cleanly with no `:status`;
    // Bun 1.5+ (like Node) rejects with ERR_HTTP2_STREAM_ERROR for any reset
    // code other than CANCEL. Accept either: no response status is received.
    const outcome = await h2Request("/h2-raw").then(
      (result) => ({ result, error: null }),
      (error: unknown) => ({ result: null, error }),
    );
    if (outcome.result) {
      expect(outcome.result.status).toBe(0);
      expect(outcome.result.body).toBe("");
    } else {
      expect(outcome.error).toMatchObject({ code: "ERR_HTTP2_STREAM_ERROR" });
      expect(String(outcome.error)).toContain("NGHTTP2_INTERNAL_ERROR");
    }

    await new Promise((r) => setTimeout(r, 100));

    const event = getAllRequestEvents().find(
      (e) => e.request_url === "/h2-raw",
    );
    expect(event).toBeDefined();
    expect(event?.status).toBe("complete");
    expect(event?.response_status ?? null).toBeNull();
  });
});

describe("HTTP/2 repeated response headers", () => {
  const defineHandler = (path: string, code: string) =>
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "h2 headers",
      method: "*",
      path,
      code,
      order: 0,
    });

  test("sends and records every Set-Cookie", async () => {
    defineHandler(
      "/h2-cookies",
      `resp.headers = [
        ["Set-Cookie", "a=1"],
        ["Set-Cookie", "b=2"],
        ["Content-Type", "text/plain"],
        ["Content-Type", "text/csv"],
      ];
      resp.body = "x";`,
    );
    const result = await h2Request("/h2-cookies");
    expect(result.headers["set-cookie"]).toEqual(["a=1", "b=2"]);
    expect(result.headers["content-type"]).toBe("text/csv");

    const event = getAllRequestEvents().find(
      (e) => e.request_url === "/h2-cookies",
    );
    expect(event?.response_headers).toEqual([
      ["set-cookie", "a=1"],
      ["set-cookie", "b=2"],
      ["content-type", "text/csv"],
    ]);
  });

  test("a handler can set Date in any case", async () => {
    const date = "Thu, 01 Jan 2026 00:00:00 GMT";
    defineHandler("/h2-date", `resp.headers = [["Date", "${date}"]];`);
    const result = await h2Request("/h2-date");
    expect(result.status).toBe(200);
    expect(result.headers.date).toBe(date);
  });

  test("a HEAD response can carry a Content-Length", async () => {
    defineHandler(
      "/h2-head",
      `resp.headers = [["Content-Length", "1234"]]; resp.body_raw = "";`,
    );
    const result = await h2Request("/h2-head", { method: "HEAD" });
    expect(result.status).toBe(200);
    expect(result.headers["content-length"]).toBe("1234");
  });

  test("adds no Content-Length to an empty HEAD response", async () => {
    defineHandler("/h2-head-unknown", `resp.body_raw = "";`);
    const result = await h2Request("/h2-head-unknown", { method: "HEAD" });
    expect(result.status).toBe(200);
    expect(result.headers["content-length"]).toBeUndefined();
  });
});

describe("HTTP/2 failures while processing", () => {
  const defineHandler = (path: string, code: string) =>
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "h2 failures",
      method: "*",
      path,
      code,
      order: 0,
    });

  test("answers a request that is deleted while its handler runs", async () => {
    defineHandler("/h2-deleted", `await sleep(200); resp.status = 201;`);
    const result = h2Request("/h2-deleted");
    await Bun.sleep(100);
    clearRequestEvents();
    expect((await result).status).toBe(201);
  });

  const recorded = (path: string) =>
    getAllRequestEvents().find((event) => event.request_url === path);

  test("answers 500 for a response that can't be sent", async () => {
    defineHandler("/h2-invalid", `resp.status = "teapot";`);
    const result = await h2Request("/h2-invalid");
    expect(result.status).toBe(500);
    expect(JSON.parse(result.body)).toEqual({
      error:
        "Error running responder script. See application logs for more details.",
    });
    expect(recorded("/h2-invalid")).toMatchObject({
      status: "complete",
      response_status: 500,
    });
  });

  test("sends none of a failed response's headers with the 500", async () => {
    defineHandler(
      "/h2-bad-header",
      `resp.headers = [["Content-Encoding", "gzip"], ["Set-Cookie", "a=1"], ["bad header", "v"]];`,
    );
    const result = await h2Request("/h2-bad-header");
    expect(result.status).toBe(500);
    expect(result.headers["content-encoding"]).toBeUndefined();
    expect(result.headers["set-cookie"]).toBeUndefined();
    expect(recorded("/h2-bad-header")?.status).toBe("error");
  });
});

describe("HTTP/2 targets with another scheme", () => {
  // Every one of these would be "/admin/users" if it were read as an http URL.
  test.each([
    "foo://h/x\\..\\admin/users",
    "foo://h/x/%2e%2e\\admin/users",
    "foo:x\\..\\admin\\users",
  ])("a guard sees the path that is forwarded: %s", async (target) => {
    const received: string[] = [];
    const backend = Bun.serve({
      port: 0,
      fetch: (req) => {
        received.push(new URL(req.url).pathname);
        return new Response("secret");
      },
    });
    const handlers = [
      ["/admin", `throw new UnauthorizedError("no");`],
      [
        "/",
        `Object.assign(resp, await forward("http://localhost:${backend.port}"));`,
      ],
    ];
    handlers.forEach(([path, code], order) =>
      createHandler({
        id: randomUUID(),
        version_id: "1",
        name: path,
        method: "*",
        path,
        code,
        order,
      }),
    );
    try {
      // nghttp2 only allows such a :path if :scheme isn't http or https
      const result = await h2Request(target, {
        headers: { ":scheme": "foo" },
      });
      expect(result.status).toBe(401);
      expect(received).toEqual([]);
      expect(getAllRequestEvents()).toMatchObject([
        { request_url: "/admin/users" },
      ]);
    } finally {
      backend.stop(true);
    }
  });

  describe("compressed request bodies", () => {
    const text = "hello over h2 ".repeat(50);

    test.each<[string, Buffer]>([
      ["gzip", gzipSync(text)],
      ["br", brotliCompressSync(text)],
    ])("are decoded for handlers and the log: %s", async (encoding, body) => {
      const path = `/h2-compressed/${encoding}`;
      createHandler({
        id: randomUUID(),
        version_id: "1",
        name: "echo body",
        method: "*",
        path,
        code: `resp.body_raw = req.body;`,
        order: 0,
      });
      const result = await h2Request(path, {
        method: "POST",
        headers: { "content-encoding": encoding },
        body,
      });
      expect(result.status).toBe(200);
      expect(result.body).toBe(text);

      const event = getAllRequestEvents().find((e) => e.request_url === path);
      expect(event?.request_body).toBe(parseBase64(btoa(text)));
      expect(event?.request_body_encoded).toBe(
        parseBase64(body.toString("base64")),
      );
    });

    test("are stored as sent when they can't be decoded", async () => {
      const path = "/h2-compressed/corrupt";
      await h2Request(path, {
        method: "POST",
        headers: { "content-encoding": "gzip" },
        body: "not gzip",
      });
      const event = getAllRequestEvents().find((e) => e.request_url === path);
      expect(event?.request_body).toBe(parseBase64(btoa("not gzip")));
      expect(event?.request_body_encoded).toBeNull();
    });
  });
});
