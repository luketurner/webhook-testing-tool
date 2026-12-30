import { describe, expect, test } from "bun:test";
import { groupHeaderValues } from "./header-values";

describe("groupHeaderValues()", () => {
  test("keeps every value of repeated headers, ignoring case", () => {
    expect(
      groupHeaderValues([
        ["Set-Cookie", "a=1"],
        ["x-one", "1"],
        ["set-cookie", "b=2"],
        ["Vary", "Origin"],
        ["Vary", "Accept"],
      ]),
    ).toEqual([
      ["Set-Cookie", ["a=1", "b=2"]],
      ["x-one", "1"],
      ["Vary", ["Origin", "Accept"]],
    ]);
  });

  test("keeps the last value of single-value headers", () => {
    expect(
      groupHeaderValues([
        ["Content-Type", "text/plain"],
        ["content-type", "text/html"],
        ["Access-Control-Allow-Origin", "*"],
        ["Access-Control-Allow-Origin", "https://a.example"],
      ]),
    ).toEqual([
      ["Content-Type", "text/html"],
      ["Access-Control-Allow-Origin", "https://a.example"],
    ]);
  });

  // Both the HTTP/1.1 and HTTP/2 servers send what this returns
  test.each([
    "Cross-Origin-Opener-Policy",
    "Cross-Origin-Opener-Policy-Report-Only",
    "Cross-Origin-Embedder-Policy",
    "Cross-Origin-Embedder-Policy-Report-Only",
    "Cross-Origin-Resource-Policy",
    "X-XSS-Protection",
    "Origin-Agent-Cluster",
    "X-DNS-Prefetch-Control",
    "Service-Worker-Allowed",
    "SourceMap",
    "Access-Control-Request-Method",
    "Sec-Fetch-Site",
    "Sec-WebSocket-Key",
    "Sec-WebSocket-Accept",
    "X-Real-IP",
  ])("keeps only the last %s", (name) => {
    expect(
      groupHeaderValues([
        [name, "first"],
        [name.toLowerCase(), "last"],
      ]),
    ).toEqual([[name, "last"]]);
  });

  test.each([
    "Accept",
    "Accept-Encoding",
    "Access-Control-Request-Headers",
    "Cache-Control",
    "Clear-Site-Data",
    "Content-Security-Policy",
    "Forwarded",
    "Link",
    "Permissions-Policy",
    "Sec-CH-UA",
    "Sec-WebSocket-Version",
    "Server-Timing",
    "Set-Cookie",
    "Vary",
    "Via",
    "WWW-Authenticate",
    "X-Forwarded-For",
  ])("keeps every %s", (name) => {
    expect(
      groupHeaderValues([
        [name, "first"],
        [name, "second"],
      ]),
    ).toEqual([[name, ["first", "second"]]]);
  });

  // A handler appends one to replace the client's
  test("keeps the last Origin", () => {
    expect(
      groupHeaderValues([
        ["origin", "https://client.example"],
        ["Origin", "https://new.example"],
      ]),
    ).toEqual([["origin", "https://new.example"]]);
  });
});
