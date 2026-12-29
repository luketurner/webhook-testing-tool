import { describe, expect, test } from "bun:test";
import { gzipSync } from "node:zlib";
import { decodeResponseBody } from "./decompress";

const text = Buffer.from("hello");

function gzipLayers(layers: number) {
  let body = text;
  for (let i = 0; i < layers; i++) body = gzipSync(body);
  const encoding = Array<string>(layers).fill("gzip").join(", ");
  return { body, encoding };
}

describe("decodeResponseBody()", () => {
  test.each([2, 3])("decodes %d stacked encodings", (layers) => {
    const { body, encoding } = gzipLayers(layers);
    const decoded = decodeResponseBody(body, [["content-encoding", encoding]]);
    expect(decoded).toEqual(text);
  });

  test("does not count identity towards the limit", () => {
    const { body, encoding } = gzipLayers(3);
    const decoded = decodeResponseBody(body, [
      ["content-encoding", `identity, ${encoding}, identity`],
    ]);
    expect(decoded).toEqual(text);
  });

  test("returns the body as sent with 4 stacked encodings", () => {
    const { body, encoding } = gzipLayers(4);
    const decoded = decodeResponseBody(body, [["content-encoding", encoding]]);
    expect(decoded).toEqual(body);
  });
});
