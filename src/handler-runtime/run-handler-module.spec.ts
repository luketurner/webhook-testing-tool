import { describe, expect, test } from "bun:test";
import {
  MODULES_UNSUPPORTED_MESSAGE,
  runHandlerCode,
} from "./run-handler-code";
import {
  MISSING_HANDLE_MESSAGE,
  type HandlerModuleOptions,
} from "./run-handler-module";

class StatusError extends Error {
  statusCode = 401;
}

/**
 * Runs `code` as the handler `main`, with `modules` as the other handlers'
 * code by module name. `handle` gets (args, out); everything also gets `out`
 * as a global.
 */
async function run(
  code: string,
  modules: Record<string, string> = {},
  options: Partial<HandlerModuleOptions> = {},
) {
  const out: Record<string, unknown> = {};
  const args = { a: 1 };
  await runHandlerCode(
    code,
    { out, StatusError },
    {
      moduleName: "main",
      loadModuleCode: (name) => modules[name] ?? null,
      handleArgs: [args, out],
      ...options,
    },
  );
  return out;
}

describe("runHandlerCode() with modules", () => {
  test("calls the exported handle function with the given arguments", async () => {
    const out = await run(`
      export async function handle(args, o) {
        o.args = args;
        o.same = o === out;
      }
    `);
    expect(out).toEqual({ args: { a: 1 }, same: true });
  });

  test("transpiles Typescript", async () => {
    const out = await run(`
      export const handle = (args: { a: number }) => { out.a = args.a satisfies number; };
    `);
    expect(out.a).toBe(1);
  });

  test("runs scripts as before, without calling handle", async () => {
    const out = await run(`out.script = true; await Promise.resolve();`);
    expect(out).toEqual({ script: true });
  });

  test("a module without handle runs its top-level code, then fails", async () => {
    const out: Record<string, unknown> = {};
    await expect(
      runHandlerCode(
        `export const x = 1; out.ran = true;`,
        { out },
        { loadModuleCode: () => null, handleArgs: [] },
      ),
    ).rejects.toThrow(MISSING_HANDLE_MESSAGE);
    expect(out.ran).toBe(true);
  });

  test("imports other handler modules", async () => {
    const out = await run(
      `
      import { double } from "@handlers/math";
      import * as greet from "@handlers/greet";
      export function handle() { out.value = double(21); out.greeting = greet.hello(); }
    `,
      {
        math: `export const double = (n: number) => n * 2;`,
        greet: `export function hello() { return "hi"; }`,
      },
    );
    expect(out).toEqual({ value: 42, greeting: "hi" });
  });

  test("imported modules can use the globals", async () => {
    const out = await run(
      `import { mark } from "@handlers/util"; export function handle() { mark(); }`,
      { util: `export function mark() { out.marked = true; }` },
    );
    expect(out.marked).toBe(true);
  });

  test("a module-only handler can import a routed one without running handle", async () => {
    const out = await run(
      `import { value } from "@handlers/routed"; export function handle() { out.value = value; }`,
      {
        routed: `export const value = 7; export function handle() { out.wrong = true; }`,
      },
    );
    expect(out).toEqual({ value: 7 });
  });

  test("supports dynamic import()", async () => {
    const out = await run(
      `export async function handle() { out.value = (await import("@handlers/lazy")).value; }`,
      { lazy: `export const value = "lazy";` },
    );
    expect(out.value).toBe("lazy");
  });

  describe("import() in a script", () => {
    test("resolves to the module's exports", async () => {
      const out = await run(
        `const { value } = await import("@handlers/lazy"); out.value = value;`,
        { lazy: `export const value = "lazy";` },
      );
      expect(out.value).toBe("lazy");
    });

    test("shares one instance of each module within an execution", async () => {
      const out = await run(
        `
        const a = await import("@handlers/counter");
        const b = await import("@handlers/user");
        out.values = [a.next(), b.value];
      `,
        {
          counter: `let count = 0; export const next = () => ++count;`,
          user: `import { next } from "@handlers/counter"; export const value = next();`,
        },
      );
      // The static import runs first, when "user" is loaded.
      expect(out.values).toEqual([2, 1]);
    });

    test("names the imported module that throws", async () => {
      await expect(
        run(`await import("@handlers/bad");`, {
          bad: `export const x = 1; throw new Error("boom");`,
        }),
      ).rejects.toThrow("Handler module 'bad': boom");
    });

    test("keeps errors that keepError picks as they are", async () => {
      const error = await run(
        `await import("@handlers/auth");`,
        { auth: `export const x = 1; throw new StatusError("nope");` },
        { keepError: (e) => e instanceof StatusError },
      ).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(StatusError);
    });

    test.each([
      ["a static import", `import "@handlers/main";`],
      ["import()", `export const x = 1; await import("@handlers/main");`],
    ])(
      "doesn't run the script again when a module it loads uses %s of it",
      async (_, b) => {
        const main = `out.n = ((out.n as number) ?? 0) + 1; await import("@handlers/b");`;
        const out: Record<string, unknown> = {};
        const modules: Record<string, string> = { main, b };
        await expect(
          runHandlerCode(
            main,
            { out },
            {
              moduleName: "main",
              loadModuleCode: (name) => modules[name] ?? null,
              handleArgs: [],
            },
          ),
        ).rejects.toThrow(
          "Handler 'main' is a script that is already running, so it can't be imported",
        );
        expect(out.n).toBe(1);
      },
    );

    test("refuses disallowed imports", async () => {
      await expect(run(`await import("node:fs");`)).rejects.toThrow(
        "Only handler modules can be imported",
      );
    });

    test("is refused without module options", async () => {
      await expect(
        runHandlerCode(`await import("@handlers/x");`, {}),
      ).rejects.toThrow(MODULES_UNSUPPORTED_MESSAGE);
    });
  });

  test.each([
    [
      "a script",
      `const all = await Promise.all([import("@handlers/x"), import("@handlers/x"), import("@handlers/z")]); out.values = all.map((m) => m.v);`,
    ],
    [
      "a module",
      `export async function handle() { const all = await Promise.all([import("@handlers/x"), import("@handlers/x"), import("@handlers/z")]); out.values = all.map((m) => m.v); }`,
    ],
  ])("supports concurrent import() calls in %s", async (_, code) => {
    const out = await run(code, {
      x: `import { w } from "@handlers/y"; export const v = w;`,
      z: `import { w } from "@handlers/y"; export const v = w;`,
      y: `await Promise.resolve(); export const w = 1;`,
    });
    expect(out.values).toEqual([1, 1, 1]);
  });

  test("supports import cycles, including back to the handler itself", async () => {
    const out = await run(
      `
      import { b } from "@handlers/b";
      export const a = () => "a";
      export function handle() { out.value = b(); }
    `,
      {
        b: `import { a } from "@handlers/main"; export const b = () => a() + "b";`,
      },
    );
    expect(out.value).toBe("ab");
  });

  test.each([
    [
      "a static import",
      `import "@handlers/legacy"; export function handle() {}`,
    ],
    ["import()", `await import("@handlers/legacy");`],
  ])("refuses %s of a script, without running it", async (_, code) => {
    for (const legacy of [`out.ran = true;`, `out.ran = true; return;`]) {
      const out: Record<string, unknown> = {};
      await expect(
        runHandlerCode(
          code,
          { out },
          { loadModuleCode: () => legacy, handleArgs: [] },
        ),
      ).rejects.toThrow(
        "Handler 'legacy' is a script, not a module; add an export to import it",
      );
      expect(out).toEqual({});
    }
  });

  test("evaluates a module imported twice only once", async () => {
    const out = await run(
      `
      import "@handlers/left";
      import "@handlers/right";
      export function handle() {}
    `,
      {
        left: `import "@handlers/shared";`,
        right: `import "@handlers/shared";`,
        shared: `out.count = ((out.count as number) ?? 0) + 1;
          export const x = 1;`,
      },
    );
    expect(out.count).toBe(1);
  });

  test.each([
    ["itself", "a", `await import("@handlers/a");`, {}],
    [
      "itself after an await",
      "a",
      `await Promise.resolve(); await import("@handlers/a");`,
      {},
    ],
    [
      "a module further up the chain",
      "a",
      `await import("@handlers/b");`,
      { b: `export const x = 1; await import("@handlers/a");` },
    ],
    [
      "a module that statically imports it",
      "b",
      `import "@handlers/b";`,
      { b: `export const x = 1; await import("@handlers/main");` },
    ],
    [
      "itself through another module's function",
      "a",
      `import { load } from "@handlers/util"; await load();`,
      { util: `export const load = () => import("@handlers/a");` },
    ],
  ])(
    "fails rather than hangs when a loading module import()s %s",
    async (_, loadingName, body, others) => {
      const a = `${body} export function handle() {}`;
      const modules: Record<string, string> = { ...others, a, main: a };
      const moduleName = body.includes("@handlers/main") ? "main" : "a";
      const result = await Promise.race([
        run(a, modules, { moduleName }).then(
          () => "resolved",
          (e: unknown) => (e as Error).message,
        ),
        Bun.sleep(1000).then(() => "hung"),
      ]);
      expect(result).toContain(
        `Handler module '${loadingName}' can't import() itself, or a module that imports it, while it is still loading`,
      );
    },
  );

  test("can import() itself once it has loaded", async () => {
    const out = await run(`
      export const value = 1;
      export async function handle() {
        out.value = (await import("@handlers/main")).value;
      }
    `);
    expect(out.value).toBe(1);
  });

  test("supports top-level await", async () => {
    const out = await run(
      `
      import { value } from "@handlers/slow";
      const mine = await Promise.resolve(2);
      export function handle() { out.value = value + mine; }
    `,
      { slow: `export const value = await Promise.resolve(40);` },
    );
    expect(out.value).toBe(42);
  });

  test.each([
    ["node:fs"],
    ["fs"],
    ["lodash"],
    ["./math"],
    ["https://example.com/x.js"],
  ])("refuses to import %s", async (specifier) => {
    await expect(
      run(`import x from "${specifier}"; export function handle() {}`),
    ).rejects.toThrow(
      `Only handler modules can be imported (@handlers/<name>), not '${specifier}'`,
    );
  });

  test("refuses disallowed dynamic imports", async () => {
    const out = await run(`
      export async function handle() {
        out.error = await import("node:fs").then(() => null, (e) => e.message);
      }
    `);
    expect(out.error).toContain("Only handler modules can be imported");
  });

  test("fails on an unknown module name", async () => {
    await expect(
      run(`import { x } from "@handlers/nope"; export function handle() {}`),
    ).rejects.toThrow("No handler module named 'nope'");
  });

  test("names the module with a syntax error", async () => {
    await expect(
      run(`import { x } from "@handlers/broken"; export function handle() {}`, {
        broken: `export const = ;`,
      }),
    ).rejects.toThrow("Handler module 'broken': ");
  });

  test("names the module whose top-level code throws", async () => {
    await expect(
      run(
        `import "@handlers/ok"; import "@handlers/bad"; export function handle() {}`,
        {
          ok: `export const ok = 1;`,
          bad: `export const x = 1; throw new Error("boom");`,
        },
      ),
    ).rejects.toThrow("Handler module 'bad': boom");
  });

  test("keeps errors that keepError picks as they are", async () => {
    const error = await run(
      `import "@handlers/auth"; export function handle() {}`,
      { auth: `export const x = 1; throw new StatusError("nope");` },
      { keepError: (e) => e instanceof StatusError },
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(StatusError);
    expect((error as Error).message).toBe("nope");
  });

  test("errors thrown by handle itself are not wrapped", async () => {
    await expect(
      run(`export function handle() { throw new Error("mine"); }`),
    ).rejects.toThrow(/^mine$/);
  });

  test("builds fresh modules for every execution", async () => {
    const modules = {
      counter: `let count = 0; export const next = () => ++count;`,
    };
    const code = `import { next } from "@handlers/counter"; export function handle() { out.value = next(); }`;
    expect((await run(code, modules)).value).toBe(1);
    expect((await run(code, modules)).value).toBe(1);
  });

  test("modules are refused without module options", async () => {
    await expect(
      runHandlerCode(`export const handle = () => {};`, {}),
    ).rejects.toThrow(MODULES_UNSUPPORTED_MESSAGE);
  });
});
