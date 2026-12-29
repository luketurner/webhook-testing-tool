import { describe, expect, test } from "bun:test";
import { Glob } from "bun";
import { readFileSync } from "node:fs";

const DIR = "src/design-system";

describe("color tokens", () => {
  test("design-system components don't hard-code colors", () => {
    const offenders: string[] = [];
    for (const file of new Glob(`${DIR}/*.tsx`).scanSync(".")) {
      const source = readFileSync(file, "utf8");
      for (const match of source.matchAll(
        /#[0-9a-fA-F]{3,8}\b|\brgba?\(|["'](?:gray|red|accent|dark)\.\d["']/g,
      )) {
        offenders.push(`${file}: ${match[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  test("every --wtt-* color that changes is given a dark-scheme value", () => {
    const css = readFileSync(`${DIR}/styles.css`, "utf8");
    const block = (selector: string) => {
      const start = css.indexOf(`${selector} {`);
      expect(start).toBeGreaterThan(-1);
      const body = css.slice(start, css.indexOf("}", start));
      return new Set(
        [...body.matchAll(/(--wtt-[\w-]+):/g)].map((match) => match[1]),
      );
    };
    const light = block(":root");
    const dark = block(':root[data-mantine-color-scheme="dark"]');
    // These follow Mantine's own text color, or stay the same in both schemes.
    const shared = new Set([
      "--wtt-text",
      "--wtt-terminal-text",
      "--wtt-frame-bg",
    ]);
    const missing = [...light].filter(
      (name) => !dark.has(name) && !shared.has(name),
    );
    expect(missing).toEqual([]);
    expect([...dark].filter((name) => !light.has(name))).toEqual([]);
  });

  test("styles.css only uses Mantine colors inside the token blocks", () => {
    const css = readFileSync(`${DIR}/styles.css`, "utf8");
    const rules = css.slice(css.indexOf("html,\nbody"));
    expect(rules.match(/--mantine-color-[\w-]+|#[0-9a-fA-F]{3,8}\b/g)).toBe(
      null,
    );
  });
});
