import { describe, expect, test } from "bun:test";
import {
  ancestorsOf,
  basename,
  filePathSchema,
  InvalidFilePathError,
  isWithin,
  joinPath,
  normalizeFilePath,
  parentOf,
} from "./path";

describe("normalizeFilePath", () => {
  test.each([
    ["/", "/"],
    ["/a", "/a"],
    ["a", "/a"],
    ["/a/b.txt", "/a/b.txt"],
    ["/a/", "/a"],
    ["uploads/", "/uploads"],
    ["/public_html/index.html", "/public_html/index.html"],
    ["/with space/ü.txt", "/with space/ü.txt"],
    // NFD "é" becomes NFC
    ["/cafe\u0301", "/caf\u00e9"],
    ["/...", "/..."],
    ["/.hidden", "/.hidden"],
  ])("%j -> %j", (input, expected) => {
    expect(normalizeFilePath(input)).toBe(expected);
  });

  test.each([
    ["", "must not be empty"],
    ["//", "empty segment"],
    ["/a//b", "empty segment"],
    ["/a/", undefined],
    ["/a/../b", '".." segment'],
    ["/..", '".." segment'],
    ["/a/./b", '"." segment'],
    ["/a\u0000b", "control character"],
    ["/a\nb", "control character"],
    ["/a\u007fb", "control character"],
    ["/\ud800", "unpaired surrogate"],
    [`/${"x".repeat(256)}`, "longer than 255"],
    [`/${"a/".repeat(600)}a`, "longer than 1024"],
  ])("rejects %j", (input, reason) => {
    if (reason === undefined) {
      expect(() => normalizeFilePath(input)).not.toThrow();
      return;
    }
    expect(() => normalizeFilePath(input)).toThrow(InvalidFilePathError);
    expect(() => normalizeFilePath(input)).toThrow(reason);
  });

  test("rejects non-strings", () => {
    expect(() => normalizeFilePath(42)).toThrow("must be a string");
    expect(() => normalizeFilePath(null)).toThrow(InvalidFilePathError);
  });
});

describe("filePathSchema", () => {
  test("normalizes valid paths and reports invalid ones as issues", () => {
    expect(filePathSchema.parse("a/b/")).toBe("/a/b");
    const result = filePathSchema.safeParse("/a/../b");
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toContain('".." segment');
  });
});

describe("path helpers", () => {
  test("parentOf", () => {
    expect(parentOf("/")).toBeNull();
    expect(parentOf("/a")).toBe("/");
    expect(parentOf("/a/b/c")).toBe("/a/b");
  });

  test("basename", () => {
    expect(basename("/")).toBe("");
    expect(basename("/a/b.txt")).toBe("b.txt");
  });

  test("joinPath", () => {
    expect(joinPath("/", "a.txt")).toBe("/a.txt");
    expect(joinPath("/a", "b/c.txt")).toBe("/a/b/c.txt");
    expect(() => joinPath("/a", "../b")).toThrow(InvalidFilePathError);
  });

  test("isWithin", () => {
    expect(isWithin("/a/b", "/a")).toBe(true);
    expect(isWithin("/a", "/a")).toBe(true);
    expect(isWithin("/ab", "/a")).toBe(false);
    expect(isWithin("/anything", "/")).toBe(true);
  });

  test("ancestorsOf", () => {
    expect(ancestorsOf("/a")).toEqual([]);
    expect(ancestorsOf("/a/b/c.txt")).toEqual(["/a", "/a/b"]);
  });
});
