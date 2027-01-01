import { describe, expect, test } from "bun:test";
import { codeEditorOptions } from "./code-editor-options";

describe("codeEditorOptions", () => {
  test("renders overflow widgets with fixed positioning so the editor frame can't clip them", () => {
    expect(codeEditorOptions(undefined).fixedOverflowWidgets).toBe(true);
  });

  test("passes the accessible label through", () => {
    expect(codeEditorOptions("Handler code").ariaLabel).toBe("Handler code");
  });
});
