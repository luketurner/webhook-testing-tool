import { describe, expect, test } from "bun:test";
import { editorSaveContentType } from "./schema";

describe("editorSaveContentType", () => {
  test("keeps a text type", () => {
    expect(editorSaveContentType("text/html;charset=utf-8")).toBeNull();
    expect(editorSaveContentType("application/json")).toBeNull();
  });

  test("makes a non-text type text/plain", () => {
    expect(editorSaveContentType("application/octet-stream")).toBe(
      "text/plain;charset=utf-8",
    );
  });
});
