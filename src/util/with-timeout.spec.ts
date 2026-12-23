import { describe, expect, test } from "bun:test";
import { withTimeout } from "./with-timeout";

describe("withTimeout", () => {
  test("passes through a promise that settles in time", async () => {
    expect(await withTimeout(Promise.resolve(1), 1000)).toBe(1);
    await expect(
      withTimeout(Promise.reject(new Error("broken")), 1000),
    ).rejects.toThrow("broken");
  });

  test("rejects a promise that never settles", async () => {
    await expect(withTimeout(new Promise(() => {}), 10)).rejects.toThrow(
      "Timed out after 10 ms",
    );
  });
});
