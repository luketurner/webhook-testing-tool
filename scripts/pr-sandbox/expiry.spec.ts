import { describe, expect, test } from "bun:test";
import { formatExpiry, parseExpiry } from "./expiry";

describe("parseExpiry", () => {
  test("reads numbers, numeric strings and ISO strings", () => {
    expect(parseExpiry(1798000000)).toBe(1798000000);
    expect(parseExpiry("1798000000")).toBe(1798000000);
    expect(parseExpiry("2027-01-05T06:26:00Z")).toBe(1799130360);
    expect(parseExpiry("2027-01-05T06:26:00.123+00:00")).toBe(1799130360);
  });

  test("treats anything else as expired", () => {
    expect(parseExpiry(undefined)).toBe(0);
    expect(parseExpiry(null)).toBe(0);
    expect(parseExpiry("soon")).toBe(0);
  });
});

describe("formatExpiry", () => {
  test("prints the same format as jq's todate", () => {
    expect(formatExpiry(1799130360)).toBe("2027-01-05T06:26:00Z");
    expect(formatExpiry(0)).toBe("1970-01-01T00:00:00Z");
  });
});
