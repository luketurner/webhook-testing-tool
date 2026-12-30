import { createHandler } from "@/handlers/model";
import { getAllRequestEvents } from "@/request-events/model";
import type { RequestEvent } from "@/request-events/schema";
import { TEST_PORT } from "@/test-config";
import { randomUUID } from "@/util/uuid";
import { parseBase64 } from "@/util/base64";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import http from "node:http";
import type net from "node:net";
import {
  brotliCompressSync,
  deflateSync,
  gzipSync,
  zstdCompressSync,
} from "node:zlib";
import { MAX_REQUEST_BODY_SIZE } from "./read-request-body";

const baseUrl = `http://localhost:${TEST_PORT}`;
const b64 = (value: string | Buffer) =>
  parseBase64(Buffer.from(value).toString("base64"));

const recorded = (path: string): RequestEvent | undefined =>
  getAllRequestEvents().find((e) => e.request_url === path);

const defineHandler = (path: string, code: string) =>
  createHandler({
    id: randomUUID(),
    version_id: "1",
    name: "compressed bodies",
    method: "*",
    path,
    code,
    order: 0,
  });

const post = (path: string, encoding: string, body: Buffer) =>
  fetch(`${baseUrl}${path}`, {
    method: "POST",
    headers: { "content-encoding": encoding, "content-type": "text/plain" },
    body: new Uint8Array(body),
  });

describe("compressed HTTP/1.1 request bodies", () => {
  const text = "hello compressed world ".repeat(50);

  test.each<[string, Buffer]>([
    ["gzip", gzipSync(text)],
    ["deflate", deflateSync(text)],
    ["br", brotliCompressSync(text)],
    ["zstd", zstdCompressSync(text)],
    ["gzip, br", brotliCompressSync(gzipSync(text))],
  ])("are decoded for handlers and the log: %s", async (encoding, body) => {
    const path = `/compressed-request/${encoding.replace(/\W/g, "")}`;
    defineHandler(path, `resp.body_raw = req.body;`);
    const response = await post(path, encoding, body);
    expect(response.status).toBe(200);
    // The handler got the decoded body.
    expect(await response.text()).toBe(text);

    const event = recorded(path);
    expect(event?.request_body).toBe(b64(text));
    expect(event?.request_body_encoded).toBe(b64(body));
    expect(event?.request_headers).toContainEqual([
      "content-encoding",
      encoding,
    ]);
  });

  test.each<[string, string, Buffer]>([
    ["corrupt data", "gzip", Buffer.from(text)],
    ["an unknown encoding", "compress", Buffer.from(text)],
  ])("are stored as sent for %s", async (name, encoding, body) => {
    const path = `/compressed-request/as-sent-${name.replace(/\W/g, "")}`;
    const response = await post(path, encoding, body);
    expect(response.status).toBe(200);
    const event = recorded(path);
    expect(event?.request_body).toBe(b64(body));
    expect(event?.request_body_encoded).toBeNull();
  });

  test("leave uncompressed bodies without an encoded copy", async () => {
    const path = "/compressed-request/plain";
    await fetch(`${baseUrl}${path}`, { method: "POST", body: text });
    const event = recorded(path);
    expect(event?.request_body).toBe(b64(text));
    expect(event?.request_body_encoded).toBeNull();
  });

  test("answer 413 for a body over the limit as sent", async () => {
    const path = "/compressed-request/too-large-sent";
    const response = await post(
      path,
      "identity",
      Buffer.alloc(MAX_REQUEST_BODY_SIZE + 1),
    );
    expect(response.status).toBe(413);
    expect(recorded(path)).toBeUndefined();
  });

  test("answer 413 for a body over the limit once decoded", async () => {
    const path = "/compressed-request/too-large-decoded";
    const response = await post(
      path,
      "gzip",
      gzipSync(Buffer.alloc(MAX_REQUEST_BODY_SIZE + 1)),
    );
    expect(response.status).toBe(413);
    expect(recorded(path)).toBeUndefined();
  });

  test("accept a body that decodes to exactly the limit", async () => {
    const path = "/compressed-request/at-limit";
    const response = await post(
      path,
      "gzip",
      gzipSync(Buffer.alloc(MAX_REQUEST_BODY_SIZE)),
    );
    expect(response.status).toBe(200);
    expect(Buffer.from(recorded(path)!.request_body!, "base64").length).toBe(
      MAX_REQUEST_BODY_SIZE,
    );
  });

  test("answer 413 for a chunked body over the limit", async () => {
    const path = "/compressed-request/too-large-chunked";
    const status = await new Promise<number>((resolve, reject) => {
      const req = http.request(
        `${baseUrl}${path}`,
        { method: "POST", headers: { "transfer-encoding": "chunked" } },
        (res) => {
          res.resume();
          resolve(res.statusCode!);
        },
      );
      req.on("error", reject);
      req.write(Buffer.alloc(MAX_REQUEST_BODY_SIZE));
      req.end(Buffer.alloc(10));
    });
    expect(status).toBe(413);
    expect(recorded(path)).toBeUndefined();
  });
});

describe("compressed responses", () => {
  const text = "hello from upstream ".repeat(50);
  let upstream: http.Server;
  let upstreamUrl: string;

  beforeAll(async () => {
    upstream = http.createServer((req, res) => {
      const encoding = req.url!.slice(1);
      res.setHeader("content-type", "text/plain");
      res.setHeader("content-encoding", encoding);
      res.end(encoding === "br" ? brotliCompressSync(text) : gzipSync(text));
    });
    await new Promise<void>((resolve) =>
      upstream.listen(0, "127.0.0.1", resolve),
    );
    upstreamUrl = `http://127.0.0.1:${(upstream.address() as net.AddressInfo).port}`;
  });

  afterAll(() => {
    upstream.close();
  });

  test.each(["gzip", "br"])(
    "from forward() are sent as is and logged decoded: %s",
    async (encoding) => {
      const path = `/compressed-response/${encoding}`;
      defineHandler(
        path,
        `Object.assign(resp, await forward("${upstreamUrl}", { ...req, url: "/${encoding}" }));`,
      );
      const response = await fetch(`${baseUrl}${path}`, { decompress: false });
      expect(response.status).toBe(200);
      expect(response.headers.get("content-encoding")).toBe(encoding);
      const sent = Buffer.from(await response.arrayBuffer());
      expect(sent.equals(Buffer.from(text))).toBe(false);

      const event = recorded(path);
      expect(event?.response_body).toBe(b64(text));
      expect(event?.response_body_encoded).toBe(b64(sent));
      expect(event?.response_headers).toContainEqual([
        "content-encoding",
        encoding,
      ]);
    },
  );

  test("that can't be decoded are logged as sent", async () => {
    const path = "/compressed-response/corrupt";
    defineHandler(
      path,
      `resp.headers = [["Content-Encoding", "gzip"]]; resp.body = "not gzip";`,
    );
    const response = await fetch(`${baseUrl}${path}`, { decompress: false });
    expect(await response.text()).toBe("not gzip");
    const event = recorded(path);
    expect(event?.response_body).toBe(b64("not gzip"));
    expect(event?.response_body_encoded).toBeNull();
  });
});
