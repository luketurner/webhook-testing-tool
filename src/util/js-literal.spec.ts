import { toJsLiteral } from "@/util/js-literal";
import { describe, expect, test } from "bun:test";

describe("toJsLiteral", () => {
  test.each([
    ["DEL", "\x7fprocess.exit()"],
    ["C1 controls", "\x80\x9b\x9f"],
    ["line separators", "a\u2028b\u2029c"],
    ["emoji", "é 日本 😀"],
    ["quotes and backslashes", `'"\`\\ \\u007f \r\n\t\0`],
  ])("escapes %s without changing the value", (_, text) => {
    const value = { [text]: text };
    const literal = toJsLiteral(value, 2);

    expect(literal).toMatch(/^[\x20-\x7e\n]*$/);
    expect(JSON.parse(literal)).toEqual(value);
  });
});
