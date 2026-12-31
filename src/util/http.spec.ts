import { describe, expect, test } from "bun:test";
import { HTTP_METHODS, httpMethodTokenSchema, isSendableMethod } from "./http";

describe("httpMethodTokenSchema", () => {
  test("accepts any RFC 9110 method token, case preserved", () => {
    for (const method of [...HTTP_METHODS, "PROPFIND", "purge", "M-SEARCH"]) {
      expect(httpMethodTokenSchema.parse(method)).toBe(method);
    }
    expect(httpMethodTokenSchema.parse("A".repeat(32))).toBe("A".repeat(32));
  });

  test("rejects things that aren't method tokens", () => {
    for (const method of [
      "",
      "GE T",
      "GET\r\n",
      "GET/1",
      "A".repeat(33),
      "PRÜFEN",
    ]) {
      expect(httpMethodTokenSchema.safeParse(method).success).toBe(false);
    }
  });
});

describe("isSendableMethod", () => {
  test("is true only for HTTP_METHODS, case-sensitively", () => {
    for (const method of HTTP_METHODS) {
      expect(isSendableMethod(method)).toBe(true);
    }
    expect(isSendableMethod("PROPFIND")).toBe(false);
    expect(isSendableMethod("get")).toBe(false);
    expect(isSendableMethod("*")).toBe(false);
  });
});
