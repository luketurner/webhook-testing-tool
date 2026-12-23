// Newlines and tabs are safe inside single quotes; other control characters
// (e.g. escape sequences) could be interpreted by the terminal on paste.
const UNSAFE_CONTROL_CHARS = /[\x00-\x08\x0b-\x1f\x7f-\x9f]/;

/**
 * Quotes a value as a single, literal POSIX shell argument.
 *
 * Values with control characters use `$'...'` quoting (bash, zsh, ksh) so the
 * characters appear as escapes instead of being pasted raw into a terminal.
 */
export function shellQuote(value: string): string {
  if (!UNSAFE_CONTROL_CHARS.test(value)) {
    return `'${value.replaceAll("'", "'\\''")}'`;
  }
  const escaped = value
    .replace(/[\\']/g, "\\$&")
    .replace(new RegExp(UNSAFE_CONTROL_CHARS, "g"), (char) =>
      Array.from(
        new TextEncoder().encode(char),
        (byte) => `\\${byte.toString(8).padStart(3, "0")}`,
      ).join(""),
    );
  return `$'${escaped}'`;
}
