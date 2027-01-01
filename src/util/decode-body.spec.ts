import { describe, expect, test } from "bun:test";
import { deflateRawSync, deflateSync, gzipSync } from "node:zlib";
import { decodeBody, decodeContentEncoding, toLoggedBody } from "./decode-body";

const text = Buffer.from("hello");

function gzipLayers(layers: number) {
  let body = text;
  for (let i = 0; i < layers; i++) body = gzipSync(body);
  const encoding = Array<string>(layers).fill("gzip").join(", ");
  return { body, encoding };
}

describe("decodeBody()", () => {
  test.each([2, 3])("decodes %d stacked encodings", (layers) => {
    const { body, encoding } = gzipLayers(layers);
    const decoded = decodeBody(body, [["content-encoding", encoding]]);
    expect(decoded).toEqual(text);
  });

  test("does not count identity towards the limit", () => {
    const { body, encoding } = gzipLayers(3);
    const decoded = decodeBody(body, [
      ["content-encoding", `identity, ${encoding}, identity`],
    ]);
    expect(decoded).toEqual(text);
  });

  test("returns the body as sent with 4 stacked encodings", () => {
    const { body, encoding } = gzipLayers(4);
    const decoded = decodeBody(body, [["content-encoding", encoding]]);
    expect(decoded).toEqual(body);
  });
});

describe("decodeContentEncoding()", () => {
  test("reports a body with no encoding as identity", () => {
    expect(decodeContentEncoding(text, [])).toEqual({ kind: "identity" });
    expect(
      decodeContentEncoding(text, [["Content-Encoding", "identity"]]),
    ).toEqual({ kind: "identity" });
  });

  test("reports a body over the size cap as too large", () => {
    const body = gzipSync(Buffer.alloc(101));
    expect(
      decodeContentEncoding(body, [["content-encoding", "gzip"]], 100),
    ).toEqual({ kind: "too-large" });
    expect(
      decodeContentEncoding(body, [["content-encoding", "gzip"]], 101),
    ).toEqual({ kind: "decoded", body: Buffer.alloc(101) });
  });

  test("reports corrupt data and unknown encodings as undecodable", () => {
    expect(decodeContentEncoding(text, [["content-encoding", "gzip"]])).toEqual(
      { kind: "undecodable" },
    );
    expect(
      decodeContentEncoding(text, [["content-encoding", "compress"]]),
    ).toEqual({ kind: "undecodable" });
  });
});

describe("decodeContentEncoding() with strictDeflate", () => {
  const decode = (body: Buffer) =>
    decodeContentEncoding(body, [["content-encoding", "deflate"]], 100, {
      strictDeflate: true,
    });

  test("accepts only zlib-wrapped deflate", () => {
    expect(decode(deflateSync(text))).toEqual({ kind: "decoded", body: text });
    expect(decode(deflateRawSync(text))).toEqual({ kind: "undecodable" });
  });
});

describe("toLoggedBody()", () => {
  test("keeps the body as sent when it was decoded", () => {
    const body = gzipSync(text);
    expect(toLoggedBody(body, [["content-encoding", "gzip"]])).toEqual({
      decoded: text,
      encoded: body,
    });
  });

  test("has no encoded copy for an unencoded body", () => {
    expect(toLoggedBody(text, [])).toEqual({ decoded: text, encoded: null });
  });

  test("has no encoded copy for a body that can't be decoded", () => {
    expect(toLoggedBody(text, [["content-encoding", "br"]])).toEqual({
      decoded: text,
      encoded: null,
    });
  });
});
