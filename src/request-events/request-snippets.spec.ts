import { describe, expect, test } from "bun:test";
import { gzipSync } from "node:zlib";
import { parseBase64 } from "@/util/base64";
import { now } from "@/util/datetime";
import { randomUUID } from "@/util/uuid";
import {
  requestAsCurl,
  requestAsFetch,
  requestAsRawHttp,
  responseAsRawHttp,
} from "./request-snippets";
import type { RequestEvent } from "./schema";

const b64 = (value: string | Buffer) =>
  parseBase64(Buffer.from(value).toString("base64"));

const gzipped = gzipSync("hello");
const url = "http://localhost:3000/hook";

const request = (overrides: Partial<RequestEvent> = {}): RequestEvent => ({
  id: randomUUID(),
  type: "inbound",
  status: "complete",
  request_method: "POST",
  request_url: "/hook",
  request_headers: [
    ["content-type", "text/plain"],
    ["content-encoding", "gzip"],
    ["content-length", String(gzipped.length)],
  ],
  request_query_params: [],
  request_body: b64("hello"),
  request_body_encoded: b64(gzipped),
  request_timestamp: now(),
  response_status: 200,
  response_status_message: "OK",
  response_headers: [
    ["content-encoding", "gzip"],
    ["content-length", String(gzipped.length)],
  ],
  response_body: b64("hello"),
  response_body_encoded: b64(gzipped),
  ...overrides,
});

describe("copying a body sent compressed", () => {
  describe("editable", () => {
    test("cURL sends the decoded body without the encoding headers", () => {
      const curl = requestAsCurl(request(), url, "editable");
      expect(curl).toContain("--data-raw 'hello'");
      expect(curl).toContain("Content-Type: text/plain");
      expect(curl).not.toContain("Content-Encoding");
      expect(curl).not.toContain("Content-Length");
    });

    test("Fetch sends the decoded body as text", () => {
      const fetch = requestAsFetch(request(), url, "editable");
      expect(fetch).toContain(`"body": "hello"`);
      expect(fetch).not.toContain("Content-Encoding");
    });

    test("Raw HTTP has the decoded body", () => {
      const raw = requestAsRawHttp(request(), url, "editable");
      expect(raw).toEndWith("\r\n\r\nhello");
      expect(raw).not.toContain("Content-Encoding");
    });

    test("the raw response has the decoded body", () => {
      const raw = responseAsRawHttp(request(), "editable");
      expect(raw).toBe("HTTP/1.1 200 OK\r\n\r\nhello");
    });
  });

  describe("as sent", () => {
    test("cURL pipes the exact bytes with the original headers", () => {
      const curl = requestAsCurl(request(), url, "as-sent");
      expect(curl).toStartWith("printf -- '\\037\\213");
      expect(curl).toContain("--data-binary @-");
      expect(curl).toContain("Content-Encoding: gzip");
    });

    test("Fetch sends the exact bytes as a Buffer", () => {
      const fetch = requestAsFetch(request(), url, "as-sent");
      expect(fetch).toContain(
        `"body": Buffer.from("${gzipped.toString("base64")}", "base64")`,
      );
      expect(fetch).toContain(`"Content-Encoding": "gzip"`);
    });

    test("Raw HTTP escapes the non-printable bytes", () => {
      const raw = requestAsRawHttp(request(), url, "as-sent");
      expect(raw).toContain("Content-Encoding: gzip\r\n");
      expect(raw).toContain("\r\n\r\n\\x1f\\x8b\\x08");
    });

    test("the raw response escapes the non-printable bytes", () => {
      const raw = responseAsRawHttp(request(), "as-sent");
      expect(raw).toStartWith(
        "HTTP/1.1 200 OK\r\nContent-Encoding: gzip\r\nContent-Length: ",
      );
      expect(raw).toContain("\r\n\r\n\\x1f\\x8b\\x08");
    });
  });

  test("a body with no encoded copy is copied as stored", () => {
    const plain = request({
      request_headers: [["content-type", "text/plain"]],
      request_body_encoded: null,
    });
    for (const mode of ["editable", "as-sent"] as const) {
      expect(requestAsRawHttp(plain, url, mode)).toBe(
        "POST /hook HTTP/1.1\r\nHost: localhost:3000\r\nContent-Type: text/plain\r\n\r\nhello",
      );
    }
  });

  test("Fetch sends a binary body that isn't text as a Buffer", () => {
    const binary = request({
      request_headers: [],
      request_body: b64(Buffer.from([0xff, 0x00])),
      request_body_encoded: null,
    });
    expect(requestAsFetch(binary, url)).toContain(
      `"body": Buffer.from("/wA=", "base64")`,
    );
  });
});
