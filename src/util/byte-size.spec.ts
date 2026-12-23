import { expect, test } from "bun:test";
import { formatByteSize } from "./byte-size";

test.each([
  [0, "0 bytes"],
  [1, "1 byte"],
  [1023, "1023 bytes"],
  [1024, "1 KB"],
  [1536, "1.5 KB"],
  [10 * 1024 * 1024, "10 MB"],
])("formatByteSize(%d) is %s", (bytes, expected) => {
  expect(formatByteSize(bytes)).toBe(expected);
});
