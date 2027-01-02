import { describe, expect, test } from "bun:test";
import { isHandlerModule } from "./detect-module";

describe("isHandlerModule()", () => {
  test.each([
    [`export function handle() {}`],
    [`export async function handle(req, resp) {}`],
    [`export const handle = () => {};`],
    [`export default function () {}`],
    [`const x = 1; export { x };`],
    [`import { a } from "@handlers/a"; resp.status = 200;`],
    [`import "@handlers/a";`],
    [`import * as a from "@handlers/a";`],
    [`export const handle = (req: HandlerRequest): void => {};`],
  ])("module: %s", (code) => {
    expect(isHandlerModule(code)).toBe(true);
  });

  test.each([
    [`resp.status = 200;`],
    [`await sleep(10); resp.body = "import x from 'y'";`],
    [`// import { x } from "@handlers/x"\nresp.status = 200;`],
    [`/* export function handle() {} */`],
    ["const s = `\nexport const x = 1;`;"],
    [`const m = await import("@handlers/x");`],
    [`import type { X } from "@handlers/x"; resp.status = 200;`],
    [`this is not valid code`],
  ])("script: %s", (code) => {
    expect(isHandlerModule(code)).toBe(false);
  });
});
