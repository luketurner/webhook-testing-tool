import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  test,
} from "bun:test";
import http from "node:http";
import https from "node:https";
import net from "node:net";
import {
  brotliCompressSync,
  deflateRawSync,
  deflateSync,
  gzipSync,
  zstdCompressSync,
} from "node:zlib";
import {
  createRequestEvent,
  deleteRequestEvent,
  getAllRequestEvents,
  getForwardedRequestEventsMeta,
  getRequestEvent,
} from "@/request-events/model";
import type { RequestEvent } from "@/request-events/schema";
import { parseBase64 } from "@/util/base64";
import { now } from "@/util/datetime";
import { fromFlatArray, type KVList } from "@/util/kv-list";
import { randomUUID } from "@/util/uuid";
import { BadGatewayError, GatewayTimeoutError } from "../errors";
import { getMtlsTestFixtures } from "../mtls-test-fixtures";
import { requestEventToHandlerRequest, type HandlerRequest } from "../schema";
import { MAX_DECOMPRESSED_SIZE } from "@/util/decode-body";
import { createForward } from "./forward";
import { MAX_RESPONSE_BODY_SIZE } from "./send-buffered-request";

interface ReceivedRequest {
  method: string;
  url: string;
  headers: KVList<string>;
  body: Buffer;
}

const b64 = (value: string | Buffer) =>
  parseBase64(Buffer.from(value).toString("base64"));

const http2Info = {
  alpn_protocol: "h2",
  stream_id: 1,
  weight: 16,
  pseudo_headers: [[":authority", "h2.example"]] as KVList<string>,
  local_settings: {},
  remote_settings: {},
  headers_frame_flags: { end_stream: true, end_headers: true },
};

const portOf = (server: net.Server) =>
  (server.address() as net.AddressInfo).port;

const listen = (server: net.Server) =>
  new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));

describe("forward()", () => {
  let received: ReceivedRequest[];
  let respond: http.RequestListener;
  let downstream: http.Server;
  let baseUrl: string;

  const onRequest: http.RequestListener = (req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => {
      received.push({
        method: req.method!,
        url: req.url!,
        headers: fromFlatArray<string>(req.rawHeaders),
        body: Buffer.concat(chunks),
      });
      respond(req, res);
    });
  };

  beforeAll(async () => {
    downstream = http.createServer(onRequest);
    await listen(downstream);
    baseUrl = `http://127.0.0.1:${portOf(downstream)}`;
  });

  afterAll(() => {
    downstream.close();
  });

  beforeEach(() => {
    received = [];
    respond = (_req, res) => res.end("ok");
  });

  /** An inbound request, and the `req` a handler mounted at `mount` sees. */
  function inbound(
    overrides: Partial<RequestEvent> = {},
    mount = "",
  ): { event: RequestEvent; req: HandlerRequest } {
    const event = createRequestEvent({
      id: randomUUID(),
      type: "inbound",
      status: "running",
      request_method: "GET",
      request_url: "/auth/realms/x",
      request_headers: [["host", "wtt.example:3000"]],
      request_query_params: [],
      request_body: null,
      request_timestamp: now(),
      ...overrides,
    });
    const req = requestEventToHandlerRequest(event);
    return { event, req: { ...req, url: req.url.slice(mount.length) } };
  }

  const headerValues = (headers: KVList<string>, name: string) =>
    headers.filter(([key]) => key.toLowerCase() === name).map(([, v]) => v);

  describe("target URL", () => {
    test("forwards the full original path by default", async () => {
      const { event, req } = inbound({}, "/auth");
      expect(req.url).toBe("/realms/x");
      await createForward(event, req)(baseUrl);
      await createForward(event, req)(baseUrl, { ...req });
      expect(received.map((r) => r.url)).toEqual([
        "/auth/realms/x",
        "/auth/realms/x",
      ]);
    });

    test("a url equal to req.url counts as unchanged without stripPrefix", async () => {
      const { event, req } = inbound({ request_url: "/auth/health" }, "/auth");
      const custom = { ...req, url: "/health" };
      await createForward(event, req)(baseUrl, custom);
      await createForward(event, req)(baseUrl, custom, { stripPrefix: true });
      expect(received.map((r) => r.url)).toEqual(["/auth/health", "/health"]);
    });

    test("stripPrefix forwards the path without the mount prefix", async () => {
      const { event, req } = inbound({}, "/auth");
      await createForward(event, req)(baseUrl, req, { stripPrefix: true });
      expect(received[0].url).toBe("/realms/x");
    });

    test("uses a custom url as given", async () => {
      const { event, req } = inbound({}, "/auth");
      await createForward(event, req)(baseUrl, { ...req, url: "/other?a=1" });
      expect(received[0].url).toBe("/other?a=1");
    });

    test("forwards a double slash after the mount prefix", async () => {
      const { event, req } = inbound(
        { request_url: "/auth//realms/x" },
        "/auth",
      );
      await createForward(event, req)(baseUrl);
      await createForward(event, req)(baseUrl, req, { stripPrefix: true });
      expect(received.map((r) => r.url)).toEqual([
        "/auth//realms/x",
        "//realms/x",
      ]);
    });

    test.each([
      "//evil.example/x",
      "/\\evil.example/x",
      "/\\/evil.example/x",
      "//user@evil.example/x",
    ])("a url can't change the host: %s", async (url) => {
      const { event, req } = inbound();
      await createForward(event, req)(baseUrl, { ...req, url });
      expect(received).toHaveLength(1);
      expect(headerValues(received[0].headers, "host")).toEqual([
        new URL(baseUrl).host,
      ]);
      expect(received[0].url).toBe(url.replaceAll("\\", "/"));
    });

    test.each([
      ["/base", "/base/auth/realms/x"],
      ["/base/", "/base/auth/realms/x"],
      ["/base?k=v#frag", "/base/auth/realms/x?k=v"],
    ])("keeps the base URL's own path: %s", async (base, expected) => {
      const { event, req } = inbound();
      await createForward(event, req)(baseUrl + base);
      expect(received[0].url).toBe(expected);
    });

    test("forwards repeated and special-character query parameters", async () => {
      const { event, req } = inbound({
        request_query_params: [
          ["a", "1"],
          ["a", "2"],
          ["redirect_uri", "http://x/?y=z&w"],
        ],
      });
      await createForward(event, req)(baseUrl);
      const url = new URL(received[0].url, baseUrl);
      expect([...url.searchParams]).toEqual(event.request_query_params);
    });
  });

  describe("request headers", () => {
    test("sends only the given headers, plus the forwarding ones", async () => {
      const { event, req } = inbound({
        request_headers: [
          ["host", "wtt.example:3000"],
          ["cookie", "a=1; b=2"],
          ["x-multi", "1"],
          ["x-multi", "2"],
        ],
      });
      await createForward(event, req)(baseUrl);
      expect(received[0].headers).toEqual([
        ["host", new URL(baseUrl).host],
        ["cookie", "a=1; b=2"],
        ["x-multi", "1"],
        ["x-multi", "2"],
        ["x-forwarded-host", "wtt.example:3000"],
        ["x-forwarded-proto", "http"],
        ["Connection", "close"],
      ]);
    });

    test("drops connection-level headers, including ones Connection names", async () => {
      const { event, req } = inbound({
        request_headers: [
          ["connection", "keep-alive, X-Secret-Hop"],
          ["keep-alive", "timeout=5"],
          ["te", "trailers"],
          ["transfer-encoding", "chunked"],
          ["upgrade", "h2c"],
          ["x-secret-hop", "1"],
          ["expect", "100-continue"],
          ["x-kept", "1"],
        ],
      });
      await createForward(event, req)(baseUrl);
      const names = received[0].headers.map(([key]) => key.toLowerCase());
      expect(names.sort()).toEqual([
        "connection",
        "host",
        "x-forwarded-proto",
        "x-kept",
      ]);
    });

    test("the client's Connection header can't remove added headers", async () => {
      const { event, req } = inbound({
        request_headers: [
          ["connection", "x-added, x-changed, x-same"],
          ["x-changed", "client"],
          ["x-same", "1"],
        ],
      });
      await createForward(event, req)(baseUrl, {
        ...req,
        headers: [
          ...req.headers.filter(([key]) => key !== "x-changed"),
          ["x-added", "1"],
          ["x-changed", "handler"],
          ["x-same", "1"],
        ],
      });
      const { headers } = received[0];
      expect(headerValues(headers, "x-added")).toEqual(["1"]);
      expect(headerValues(headers, "x-changed")).toEqual(["handler"]);
      expect(headerValues(headers, "x-same")).toEqual(["1"]);
    });

    test("removes headers Connection names if the handler drops it", async () => {
      const { event, req } = inbound({
        request_headers: [
          ["connection", "x-hop"],
          ["x-hop", "1"],
        ],
      });
      await createForward(event, req)(baseUrl, {
        ...req,
        headers: req.headers.filter(([key]) => key !== "connection"),
      });
      expect(headerValues(received[0].headers, "x-hop")).toEqual([]);
    });

    test("keeps existing X-Forwarded-* headers", async () => {
      const { event, req } = inbound({
        request_headers: [
          ["host", "internal"],
          ["x-forwarded-host", "public.example"],
          ["x-forwarded-proto", "https"],
        ],
      });
      await createForward(event, req)(baseUrl);
      const { headers } = received[0];
      expect(headerValues(headers, "x-forwarded-host")).toEqual([
        "public.example",
      ]);
      expect(headerValues(headers, "x-forwarded-proto")).toEqual(["https"]);
    });

    test("a handler replaces X-Forwarded-Host by filtering the old one out", async () => {
      const { event, req } = inbound({
        request_headers: [["x-forwarded-host", "first.example"]],
      });
      await createForward(event, req)(baseUrl, {
        ...req,
        headers: [
          ...req.headers.filter(
            ([name]) => name.toLowerCase() !== "x-forwarded-host",
          ),
          ["x-forwarded-host", "sso.example.com"],
        ],
      });
      expect(headerValues(received[0].headers, "x-forwarded-host")).toEqual([
        "sso.example.com",
      ]);
    });

    test("preserveHost sends the client's Host", async () => {
      const { event, req } = inbound();
      await createForward(event, req)(baseUrl, req, { preserveHost: true });
      expect(headerValues(received[0].headers, "host")).toEqual([
        "wtt.example:3000",
      ]);
    });

    test("sends and records only the last value of single-value headers", async () => {
      const { event, req } = inbound({
        request_headers: [
          ["host", "wtt.example:3000"],
          ["authorization", "client"],
          ["cookie", "a=1"],
        ],
      });
      await createForward(event, req)(
        baseUrl,
        {
          ...req,
          headers: [
            ...req.headers,
            ["x-multi", "1"],
            ["Authorization", "handler"],
            ["Host", "added.example"],
            ["x-multi", "2"],
          ],
        },
        { preserveHost: true },
      );
      const sent: KVList<string> = [
        ["host", "added.example"],
        ["cookie", "a=1"],
        ["x-multi", "1"],
        ["Authorization", "handler"],
        ["x-multi", "2"],
        ["x-forwarded-host", "wtt.example:3000"],
        ["x-forwarded-proto", "http"],
      ];
      const [child] = getForwardedRequestEventsMeta(event.id);
      expect(getRequestEvent(child.id).request_headers).toEqual(sent);
      const { headers } = received[0];
      expect(headerValues(headers, "host")).toEqual(["added.example"]);
      expect(headerValues(headers, "authorization")).toEqual(["handler"]);
      expect(headerValues(headers, "x-multi")).toEqual(["1", "2"]);
    });

    test("a client's hop-by-hop header can't displace a handler's value", async () => {
      const { event, req } = inbound({
        request_headers: [
          ["connection", "authorization"],
          ["authorization", "client"],
        ],
      });
      await createForward(event, req)(baseUrl, {
        ...req,
        headers: [["authorization", "handler"], ...req.headers],
      });
      expect(headerValues(received[0].headers, "authorization")).toEqual([
        "handler",
      ]);
    });

    test("uses :authority and https for HTTP/2 requests", async () => {
      const { event, req } = inbound({
        request_headers: [],
        http_version: "2.0",
        http2_info: {
          alpn_protocol: "h2",
          stream_id: 1,
          weight: 16,
          pseudo_headers: [[":authority", "h2.example"]],
          local_settings: {},
          remote_settings: {},
          headers_frame_flags: { end_stream: true, end_headers: true },
        },
      });
      await createForward(event, req)(baseUrl);
      const { headers } = received[0];
      expect(headerValues(headers, "x-forwarded-host")).toEqual(["h2.example"]);
      expect(headerValues(headers, "x-forwarded-proto")).toEqual(["https"]);
    });

    test.each([false, true])(
      "drops Content-Encoding for a body WTT already decompressed (HTTP/2: %p)",
      async (http2) => {
        const { event, req } = inbound({
          request_method: "POST",
          request_headers: [["content-encoding", "gzip"]],
          request_body: b64("plain text"),
          request_body_encoded: b64(gzipSync("plain text")),
          ...(http2 && { http_version: "2.0", http2_info: http2Info }),
        });
        await createForward(event, req)(baseUrl);
        expect(headerValues(received[0].headers, "content-encoding")).toEqual(
          [],
        );
        expect(received[0].body.toString()).toBe("plain text");
      },
    );

    test("keeps Content-Encoding for a body WTT couldn't decode", async () => {
      const { event, req } = inbound({
        request_method: "POST",
        request_headers: [["content-encoding", "gzip"]],
        request_body: b64("not gzip"),
      });
      await createForward(event, req)(baseUrl);
      expect(headerValues(received[0].headers, "content-encoding")).toEqual([
        "gzip",
      ]);
      expect(received[0].body.toString()).toBe("not gzip");
    });

    test("keeps Content-Encoding if the handler brotli-compressed it", async () => {
      const { event, req } = inbound({
        request_method: "POST",
        request_headers: [["content-encoding", "br"]],
        request_body: b64("plain text"),
        request_body_encoded: b64(brotliCompressSync("plain text")),
      });
      const compressed = brotliCompressSync("new text");
      await createForward(event, req)(baseUrl, {
        ...req,
        body: b64(compressed),
      });
      expect(headerValues(received[0].headers, "content-encoding")).toEqual([
        "br",
      ]);
      expect(received[0].body.equals(compressed)).toBe(true);
    });
  });

  test.each<[string, Buffer]>([
    ["gzip", gzipSync("plain text")],
    ["deflate", deflateRawSync("plain text")],
  ])(
    "keeps Content-Encoding if the handler sends the %s bytes as sent",
    async (encoding, sent) => {
      const { event, req } = inbound({
        request_method: "POST",
        request_headers: [["content-encoding", encoding]],
        request_body: b64("plain text"),
        request_body_encoded: b64(sent),
      });
      await createForward(event, req)(baseUrl, {
        ...req,
        body: event.request_body_encoded,
      });
      expect(headerValues(received[0].headers, "content-encoding")).toEqual([
        encoding,
      ]);
      expect(received[0].body.equals(sent)).toBe(true);
    },
  );

  describe("a body the handler replaced", () => {
    const post = () =>
      inbound({
        request_method: "POST",
        request_headers: [["content-encoding", "gzip"]],
        request_body: b64("plain text"),
      });

    test("keeps Content-Encoding if the handler compressed it", async () => {
      const { event, req } = post();
      const gzipped = gzipSync("new text");
      await createForward(event, req)(baseUrl, {
        ...req,
        body: b64(gzipped),
      });
      expect(headerValues(received[0].headers, "content-encoding")).toEqual([
        "gzip",
      ]);
      expect(received[0].body.equals(gzipped)).toBe(true);
    });

    test("keeps a Content-Encoding the handler appended", async () => {
      const { event, req } = inbound({
        request_method: "POST",
        request_headers: [["content-encoding", "deflate"]],
        request_body: b64("plain text"),
      });
      const gzipped = gzipSync("new text");
      await createForward(event, req)(baseUrl, {
        ...req,
        headers: [...req.headers, ["content-encoding", "gzip"]],
        body: b64(gzipped),
      });
      expect(headerValues(received[0].headers, "content-encoding")).toEqual([
        "gzip",
      ]);
    });

    test("drops Content-Encoding if the new body isn't compressed", async () => {
      const { event, req } = post();
      await createForward(event, req)(baseUrl, {
        ...req,
        body: b64("new text"),
      });
      expect(headerValues(received[0].headers, "content-encoding")).toEqual([]);
    });

    const postDeflate = () =>
      inbound({
        request_method: "POST",
        request_headers: [["content-encoding", "deflate"]],
        request_body: b64("plain text"),
      });

    test("keeps Content-Encoding if the handler deflated it", async () => {
      const { event, req } = postDeflate();
      const deflated = deflateSync("new text");
      await createForward(event, req)(baseUrl, {
        ...req,
        body: b64(deflated),
      });
      expect(headerValues(received[0].headers, "content-encoding")).toEqual([
        "deflate",
      ]);
      expect(received[0].body.equals(deflated)).toBe(true);
    });

    test("drops Content-Encoding for plain text that looks like a zlib header", async () => {
      const { event, req } = postDeflate();
      await createForward(event, req)(baseUrl, {
        ...req,
        body: b64("Xf is plain text"),
      });
      expect(headerValues(received[0].headers, "content-encoding")).toEqual([]);
    });

    test("drops Content-Encoding for bytes that parse as raw deflate", async () => {
      const { event, req } = postDeflate();
      // An empty final block, which inflateRawSync accepts, ignoring the rest.
      await createForward(event, req)(baseUrl, {
        ...req,
        body: b64(Buffer.from("\x03\x00 plain bytes")),
      });
      expect(headerValues(received[0].headers, "content-encoding")).toEqual([]);
    });
  });

  describe("bodies", () => {
    const binary = Buffer.from([0, 255, 128, 10, 13, 0]);

    test("sends binary bodies with the right Content-Length", async () => {
      const { event, req } = inbound({
        request_method: "POST",
        request_headers: [["content-length", "999"]],
        request_body: b64(binary),
      });
      await createForward(event, req)(baseUrl);
      expect(received[0].body.equals(binary)).toBe(true);
      expect(headerValues(received[0].headers, "content-length")).toEqual([
        "6",
      ]);
    });

    test("sends a GET body", async () => {
      const { event, req } = inbound({ request_body: b64("search") });
      await createForward(event, req)(baseUrl);
      expect(received[0].method).toBe("GET");
      expect(received[0].body.toString()).toBe("search");
    });

    test("sends Content-Length: 0 for an empty POST", async () => {
      const { event, req } = inbound({ request_method: "POST" });
      await createForward(event, req)(baseUrl);
      expect(headerValues(received[0].headers, "content-length")).toEqual([
        "0",
      ]);
    });

    test("returns compressed responses untouched", async () => {
      const gzipped = gzipSync("hello");
      respond = (_req, res) => {
        res.setHeader("content-encoding", "gzip");
        res.end(gzipped);
      };
      const { event, req } = inbound();
      const response = await createForward(event, req)(baseUrl);
      expect(response.body_raw).toBe(b64(gzipped));
      expect(headerValues(response.headers, "content-encoding")).toEqual([
        "gzip",
      ]);
    });

    test("returns an empty body as an empty string", async () => {
      respond = (_req, res) => res.writeHead(204).end();
      const { event, req } = inbound();
      const response = await createForward(event, req)(baseUrl);
      expect(response.status).toBe(204);
      expect(response.body_raw).toBe(parseBase64(""));
    });

    test("keeps Content-Length on HEAD responses only", async () => {
      respond = (_req, res) => {
        res.setHeader("content-length", "2");
        res.end("ok");
      };
      const get = inbound();
      const head = inbound({ request_method: "HEAD" });
      const getResponse = await createForward(get.event, get.req)(baseUrl);
      const headResponse = await createForward(head.event, head.req)(baseUrl);
      expect(headerValues(getResponse.headers, "content-length")).toEqual([]);
      expect(headerValues(headResponse.headers, "content-length")).toEqual([
        "2",
      ]);
    });
  });

  test("drops a HEAD response's Content-Length for a GET request", async () => {
    respond = (_req, res) => {
      res.setHeader("content-length", "1234");
      res.end();
    };
    const { event, req } = inbound();
    const response = await createForward(event, req)(baseUrl, {
      ...req,
      method: "HEAD",
    });
    expect(headerValues(response.headers, "content-length")).toEqual([]);
  });

  test("forwards after the original request was deleted", async () => {
    const { event, req } = inbound();
    deleteRequestEvent(event.id);
    const response = await createForward(event, req)(baseUrl);
    expect(response.body_raw).toBe(b64("ok"));
    const [outbound] = getAllRequestEvents();
    expect(getRequestEvent(outbound.id).parent_request_id).toBeNull();
  });

  describe("responses", () => {
    test("returns redirects as they are, with every Set-Cookie", async () => {
      respond = (_req, res) => {
        res.writeHead(302, "Go There", [
          ["Location", "http://127.0.0.1:1/elsewhere"],
          ["Set-Cookie", "a=1"],
          ["Set-Cookie", "b=2"],
        ]);
        res.end();
      };
      const { event, req } = inbound();
      const response = await createForward(event, req)(baseUrl);
      expect(response.status).toBe(302);
      expect(response.statusMessage).toBe("Go There");
      expect(headerValues(response.headers, "location")).toEqual([
        "http://127.0.0.1:1/elsewhere",
      ]);
      expect(headerValues(response.headers, "set-cookie")).toEqual([
        "a=1",
        "b=2",
      ]);
      expect(headerValues(response.headers, "connection")).toEqual([]);
      expect(received).toHaveLength(1);
    });

    test.each([404, 503, 700, 999])(
      "returns a %d without throwing",
      async (status) => {
        respond = (_req, res) => res.writeHead(status).end("nope");
        const { event, req } = inbound();
        const response = await createForward(event, req)(baseUrl);
        expect(response.status).toBe(status);
        expect(response.body_raw).toBe(b64("nope"));
      },
    );
  });

  describe("failures", () => {
    const failure = (promise: Promise<unknown>) =>
      promise.then(
        () => {
          throw new Error("Expected forward() to reject");
        },
        (error: Error) => error,
      );

    const onlyChildStatus = (event: RequestEvent) => {
      const children = getForwardedRequestEventsMeta(event.id);
      expect(children).toHaveLength(1);
      return children[0].status;
    };

    test("throws BadGatewayError when the connection is refused", async () => {
      const closed = net.createServer();
      await listen(closed);
      const port = portOf(closed);
      await new Promise((resolve) => closed.close(resolve));

      const { event, req } = inbound();
      const error = await failure(
        createForward(event, req)(`http://127.0.0.1:${port}`),
      );
      expect(error).toBeInstanceOf(BadGatewayError);
      expect(error.message).toContain("ECONNREFUSED");
      expect(onlyChildStatus(event)).toBe("error");
    });

    test.each([
      ["a truncated body", "HTTP/1.1 200 OK\r\nContent-Length: 9\r\n\r\nabc"],
      ["an unstorable status", "HTTP/1.1 099 Odd\r\nContent-Length: 0\r\n\r\n"],
      ["no response", ""],
    ])("throws BadGatewayError for %s", async (_name, data) => {
      const broken = net.createServer((socket) => {
        socket.on("error", () => {});
        socket.on("data", () => socket.end(data));
      });
      await listen(broken);
      try {
        const { event, req } = inbound();
        const error = await failure(
          createForward(event, req)(`http://127.0.0.1:${portOf(broken)}`),
        );
        expect(error).toBeInstanceOf(BadGatewayError);
        expect(onlyChildStatus(event)).toBe("error");
      } finally {
        broken.close();
      }
    });

    test("rejects a response cut off before its Content-Length", async () => {
      const truncating = net.createServer((socket) => {
        socket.on("error", () => {});
        socket.on("data", () => {
          socket.write(
            "HTTP/1.1 200 OK\r\nContent-Length: 100\r\n\r\nabc",
            () => socket.destroy(),
          );
        });
      });
      await listen(truncating);
      try {
        const { event, req } = inbound();
        const error = await failure(
          createForward(event, req)(`http://127.0.0.1:${portOf(truncating)}`),
        );
        expect(error).toBeInstanceOf(BadGatewayError);
        expect(error.message).toContain("closed mid-response");
        expect(onlyChildStatus(event)).toBe("error");
      } finally {
        truncating.close();
      }
    });

    test("throws BadGatewayError for a response over the size limit", async () => {
      // Chunked, so only counting the bytes can catch it.
      respond = (_req, res) => {
        res.write(Buffer.alloc(MAX_RESPONSE_BODY_SIZE));
        res.end("x");
      };
      const { event, req } = inbound();
      const error = await failure(createForward(event, req)(baseUrl));
      expect(error).toBeInstanceOf(BadGatewayError);
      expect(error.message).toContain("larger than 10 MB");
      expect(onlyChildStatus(event)).toBe("error");
    });

    test("returns a response at the size limit", async () => {
      respond = (_req, res) => res.end(Buffer.alloc(MAX_RESPONSE_BODY_SIZE));
      const { event, req } = inbound();
      const response = await createForward(event, req)(baseUrl);
      expect(Buffer.from(response.body_raw, "base64")).toHaveLength(
        MAX_RESPONSE_BODY_SIZE,
      );
    });

    test.each([
      ["keeps the connection open", false],
      ["closes the connection", true],
    ])(
      "throws BadGatewayError at once for a 101 when the server %s",
      async (_name, close) => {
        const upgrading = net.createServer((socket) => {
          socket.on("error", () => {});
          socket.on("data", () => {
            socket.write(
              "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n\r\n",
            );
            if (close) socket.end();
          });
        });
        await listen(upgrading);
        try {
          const { event, req } = inbound();
          // Waiting for this would exceed the test's own time limit.
          const error = await failure(
            createForward(event, req)(
              `http://127.0.0.1:${portOf(upgrading)}`,
              req,
              { timeout: 60_000 },
            ),
          );
          expect(error).toBeInstanceOf(BadGatewayError);
          expect(onlyChildStatus(event)).toBe("error");
        } finally {
          upgrading.close();
        }
      },
    );

    test.each([
      ["no response", () => {}],
      [
        "an unfinished response",
        (_req: http.IncomingMessage, res: http.ServerResponse) => {
          res.write("partial");
        },
      ],
    ])("throws GatewayTimeoutError after the timeout: %s", async (_n, r) => {
      respond = r;
      const { event, req } = inbound();
      const error = await failure(
        createForward(event, req)(baseUrl, req, { timeout: 100 }),
      );
      expect(error).toBeInstanceOf(GatewayTimeoutError);
      expect(error.message).toContain("100 ms");
      expect(onlyChildStatus(event)).toBe("error");
    });

    test("still returns the response if its event was deleted meanwhile", async () => {
      const { event, req } = inbound();
      respond = (_req, res) => {
        deleteRequestEvent(getForwardedRequestEventsMeta(event.id)[0].id);
        res.end("ok");
      };
      const response = await createForward(event, req)(baseUrl);
      expect(response.body_raw).toBe(b64("ok"));
    });
  });

  describe("TLS", () => {
    let tlsServer: https.Server;
    let tlsUrl: string;

    beforeAll(async () => {
      const { server } = await getMtlsTestFixtures();
      tlsServer = https.createServer(server, onRequest);
      await listen(tlsServer);
      tlsUrl = `https://localhost:${portOf(tlsServer)}`;
    });

    afterAll(() => {
      tlsServer.close();
    });

    test("rejects an untrusted certificate by default", async () => {
      const { event, req } = inbound();
      const promise = createForward(event, req)(tlsUrl);
      expect(promise).rejects.toBeInstanceOf(BadGatewayError);
      await promise.catch(() => {});
      expect(received).toEqual([]);
    });

    test("accepts it with insecure", async () => {
      const { event, req } = inbound();
      const response = await createForward(event, req)(tlsUrl, req, {
        insecure: true,
      });
      expect(response.body_raw).toBe(b64("ok"));
    });
  });

  describe("argument validation", () => {
    test.each<[string, (req: HandlerRequest) => unknown[], string]>([
      ["missing base URL", () => [], "baseUrl: must be a string"],
      ["bad protocol", () => ["ftp://x"], "baseUrl: must be a full http://"],
      ["path as base URL", () => ["/x"], "baseUrl: must be a full http://"],
      ["credentials", () => ["http://u:p@x"], "must not contain credentials"],
      [
        "header object",
        (req) => [baseUrl, { ...req, headers: { ...req.headers, a: "b" } }],
        "request.headers: must be a list of [name, value] string pairs",
      ],
      [
        "header injection",
        (req) => [baseUrl, { ...req, headers: [["a", "b\r\nc: d"]] }],
        'request.headers: contains an invalid name or value for "a"',
      ],
      [
        "body that isn't base64",
        (req) => [baseUrl, { ...req, body: '{"a":1}' }],
        "request.body: must be a base64 string",
      ],
      [
        "full URL as url",
        (req) => [baseUrl, { ...req, url: "http://x/" }],
        "request.url: must be a path starting with /",
      ],
      [
        "misspelled option",
        (req) => [baseUrl, req, { preservehost: true }],
        "preservehost",
      ],
      ["bad timeout", (req) => [baseUrl, req, { timeout: 0 }], "timeout"],
    ])("%s", async (_name, args, message) => {
      const { event, req } = inbound();
      const [base, request, options] = args(req);
      const promise = createForward(event, req)(base, request, options);
      expect(promise).rejects.toThrow(message);
      await promise.catch(() => {});
      expect(received).toEqual([]);
      expect(getForwardedRequestEventsMeta(event.id)).toEqual([]);
    });
  });

  test("records an outbound event linked to the original request", async () => {
    respond = (_req, res) => {
      res.setHeader("x-from", "downstream");
      res.statusCode = 201;
      res.end("created");
    };
    const { event, req } = inbound({
      request_method: "POST",
      request_query_params: [["q", "1"]],
    });
    await createForward(event, req)(baseUrl, {
      ...req,
      headers: [["x-rewritten", "yes"]],
      body: b64("new body"),
    });

    const [child] = getForwardedRequestEventsMeta(event.id);
    const stored = getRequestEvent(child.id);
    expect(stored).toMatchObject({
      type: "outbound",
      status: "complete",
      parent_request_id: event.id,
      request_method: "POST",
      request_url: `${baseUrl}/auth/realms/x`,
      request_query_params: [["q", "1"]],
      request_body: b64("new body"),
      response_status: 201,
      response_body: b64("created"),
    });
    expect(stored.request_headers).toContainEqual(["x-rewritten", "yes"]);
    expect(stored.response_headers).toContainEqual(["x-from", "downstream"]);
  });

  test("logs a compressed request body decoded and as sent", async () => {
    const { event, req } = inbound({ request_method: "POST" });
    const gzipped = gzipSync("request text");
    await createForward(event, req)(baseUrl, {
      ...req,
      headers: [["content-encoding", "gzip"]],
      body: b64(gzipped),
    });
    expect(received[0].body.equals(gzipped)).toBe(true);
    const [child] = getForwardedRequestEventsMeta(event.id);
    const stored = getRequestEvent(child.id);
    expect(stored.request_body).toBe(b64("request text"));
    expect(stored.request_body_encoded).toBe(b64(gzipped));
  });

  describe("the logged response body", () => {
    const text = "hello ".repeat(100);

    async function forwardResponse(encoding: string, body: Buffer) {
      respond = (_req, res) => {
        res.setHeader("content-encoding", encoding);
        res.end(body);
      };
      const { event, req } = inbound();
      const response = await createForward(event, req)(baseUrl);
      // The handler gets the response as sent, whatever is logged.
      expect(response.body_raw).toBe(b64(body));
      expect(headerValues(response.headers, "content-encoding")).toEqual([
        encoding,
      ]);
      const [child] = getForwardedRequestEventsMeta(event.id);
      const stored = getRequestEvent(child.id);
      expect(stored.response_headers).toContainEqual([
        "content-encoding",
        encoding,
      ]);
      // The bytes as sent are kept only when they were decoded.
      expect(stored.response_body_encoded ?? null).toBe(
        stored.response_body === b64(body) ? null : b64(body),
      );
      return stored.response_body;
    }

    test.each<[string, Buffer]>([
      ["gzip", gzipSync(text)],
      ["X-GZIP", gzipSync(text)],
      ["deflate", deflateSync(text)],
      ["deflate", deflateRawSync(text)],
      ["br", brotliCompressSync(text)],
      ["zstd", zstdCompressSync(text)],
      ["identity", Buffer.from(text)],
      ["gzip, br", brotliCompressSync(gzipSync(text))],
    ])("is decoded: %s", async (encoding, body) => {
      expect(await forwardResponse(encoding, body)).toBe(b64(text));
    });

    test.each<[string, string, Buffer]>([
      ["an unknown encoding", "compress", Buffer.from(text)],
      ["one unknown encoding of two", "compress, gzip", gzipSync(text)],
      ["corrupt data", "gzip", Buffer.from(text)],
      ["a truncated body", "br", brotliCompressSync(text).subarray(0, -3)],
      [
        "too much decoded data",
        "gzip",
        gzipSync(Buffer.alloc(MAX_DECOMPRESSED_SIZE + 1)),
      ],
    ])("is stored as sent for %s", async (_name, encoding, body) => {
      expect(await forwardResponse(encoding, body)).toBe(b64(body));
    });
  });
});
