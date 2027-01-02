import { describe, expect, test } from "bun:test";
import {
  MODULE_NAME_PATTERN,
  toModuleName,
  uniqueModuleName,
} from "./module-name";

describe("toModuleName()", () => {
  test.each([
    ["Auth helpers", "auth-helpers"],
    ["  Layout!  ", "layout"],
    ["GET /users/:id", "get-users-id"],
    ["snake_case stays", "snake_case-stays"],
    ["Ünïcode & symbols", "n-code-symbols"],
    ["", "handler"],
    ["!!!", "handler"],
  ])("%j becomes %j", (name, expected) => {
    expect(toModuleName(name)).toBe(expected);
    expect(MODULE_NAME_PATTERN.test(expected)).toBe(true);
  });
});

describe("uniqueModuleName()", () => {
  test("returns the name when it's free", () => {
    expect(uniqueModuleName("auth", () => false)).toBe("auth");
  });

  test("adds -2, -3… on clashes", () => {
    const taken = new Set(["auth", "auth-2"]);
    expect(uniqueModuleName("auth", (n) => taken.has(n))).toBe("auth-3");
  });
});

describe("MODULE_NAME_PATTERN", () => {
  test.each([["Auth"], ["a b"], ["a/b"], [""], ["a.b"]])(
    "rejects %j",
    (name) => {
      expect(MODULE_NAME_PATTERN.test(name)).toBe(false);
    },
  );
});
