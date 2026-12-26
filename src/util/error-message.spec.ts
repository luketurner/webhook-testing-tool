import { describe, expect, test } from "bun:test";
import { runInNewContext } from "vm";
import { getErrorMessage } from "./error-message";

describe("getErrorMessage()", () => {
  test.each([
    [new Error("boom"), "boom"],
    [runInNewContext(`new TypeError("from a VM")`), "from a VM"],
    ["just a string", "just a string"],
    [null, "null"],
    [undefined, "undefined"],
    [Object.create(null), "Unknown error"],
  ])("%p", (error, expected) => {
    expect(getErrorMessage(error)).toBe(expected);
  });
});
