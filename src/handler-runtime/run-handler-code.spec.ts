import { describe, expect, spyOn, test } from "bun:test";
import { runInContext } from "node:vm";
import { createHandlerContext, runHandlerCode } from "./run-handler-code";

/** Runs handler code that puts its result in `out.value`, and returns it. */
async function run(code: string): Promise<unknown> {
  const out: { value?: unknown } = {};
  await runHandlerCode(code, { out });
  return out.value;
}

describe("createHandlerContext()", () => {
  const isLoaded = (context: object) =>
    "value" in Object.getOwnPropertyDescriptor(context, "_")!;

  test("only evaluates es-toolkit once a handler reads _", () => {
    const context = createHandlerContext({});
    runInContext("1 + 1", context);
    expect(isLoaded(context)).toBe(false);
    runInContext("_.chunk([1, 2], 1)", context);
    expect(isLoaded(context)).toBe(true);
  });

  test("doesn't evaluate es-toolkit when the handler declares its own _", () => {
    const context = createHandlerContext({});
    runInContext("(() => { const _ = 1; return _; })()", context);
    expect(isLoaded(context)).toBe(false);
  });
});

describe("runHandlerCode()", () => {
  test("provides es-toolkit as _", async () => {
    expect(await run("out.value = _.chunk([1, 2, 3], 2)")).toEqual([
      [1, 2],
      [3],
    ]);
  });

  test("_ recognizes values created by the handler", async () => {
    const value = await run(`out.value = {
      isMap: _.isMap(new Map()),
      isDate: _.isDate(new Date()),
      isError: _.isError(new Error()),
      isPlainObject: _.isPlainObject({}),
      clonedMap: _.cloneDeep(new Map([["a", 1]])).get("a"),
      clonedError: _.cloneDeep(new TypeError("oops")) instanceof TypeError,
    }`);
    expect(value).toEqual({
      isMap: true,
      isDate: true,
      isError: true,
      isPlainObject: true,
      clonedMap: 1,
      clonedError: true,
    });
  });

  test("_.withTimeout rejects when the time runs out", async () => {
    expect(run("await _.withTimeout(() => _.delay(1000), 1)")).rejects.toThrow(
      "timed out",
    );
  });

  test.each(["const _ = 5;", "let _ = 5;", "var _ = 5;", "_ = 5;"])(
    "handlers can use their own _ with `%s`",
    async (declaration) => {
      expect(await run(`${declaration} out.value = _;`)).toBe(5);
    },
  );

  test("changes to _ don't leak into the next run", async () => {
    await run("_.chunk = null; _.extra = 1;");
    expect(await run("out.value = [typeof _.chunk, typeof _.extra]")).toEqual([
      "function",
      "undefined",
    ]);
  });

  test("doesn't expose the library's own dependencies as globals", async () => {
    expect(
      await run(
        "_.noop(); out.value = [typeof setTimeout, typeof module, typeof AbortController]",
      ),
    ).toEqual(["undefined", "undefined", "undefined"]);
  });

  test("logs errors thrown in timer callbacks instead of crashing", async () => {
    const consoleError = spyOn(console, "error").mockImplementation(() => {});
    try {
      await run(
        "_.debounce(() => { throw new Error('late') }, 1)(); await _.delay(20);",
      );
      expect(consoleError).toHaveBeenCalledTimes(1);
      expect(String(consoleError.mock.calls[0][1])).toContain("late");
    } finally {
      consoleError.mockRestore();
    }
  });

  test.each([
    ["debounce", "_.debounce(fail, 1)"],
    ["debounce (leading)", "_.debounce(fail, 1, { edges: ['leading'] })"],
    ["throttle (leading)", "_.throttle(fail, 1)"],
    ["throttle (trailing)", "_.throttle(fail, 1, { edges: ['trailing'] })"],
  ])("logs rejections from async %s callbacks", async (_name, limited) => {
    const consoleError = spyOn(console, "error").mockImplementation(() => {});
    try {
      await run(`
        const fail = async () => { throw new Error('late') };
        ${limited}();
        await _.delay(20);
      `);
      expect(consoleError).toHaveBeenCalledTimes(1);
      expect(String(consoleError.mock.calls[0][1])).toContain("late");
    } finally {
      consoleError.mockRestore();
    }
  });

  test("_.debounce and _.throttle keep `this`, arguments and methods", async () => {
    const value = await run(`
      const calls = [];
      const record = function (...args) { calls.push([this.name, ...args]) };
      for (const limit of [_.debounce, _.throttle]) {
        const limited = limit(record, 1000, { edges: ["trailing"] });
        limited.call({ name: "flushed" }, 1, 2);
        limited.flush();
        limited.call({ name: "cancelled" });
        limited.cancel();
        limited.flush();
      }
      out.value = calls;
    `);
    expect(value).toEqual([
      ["flushed", 1, 2],
      ["flushed", 1, 2],
    ]);
  });

  test("_.throttle still throws synchronous errors to the caller", async () => {
    expect(
      run("_.throttle(() => { throw new Error('now') }, 1)()"),
    ).rejects.toThrow("now");
  });
});
