// JSON.stringify output limited to printable ASCII and newlines, so it is safe
// to paste into a terminal. The Node REPL treats a pasted DEL as Backspace.
export function toJsLiteral(value: unknown, space?: number): string {
  return JSON.stringify(value, null, space).replace(
    /[\x7f-\uffff]/g,
    (unit) => `\\u${unit.charCodeAt(0).toString(16).padStart(4, "0")}`,
  );
}
