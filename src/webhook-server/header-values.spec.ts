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
