// Newlines are safe inside single quotes; other control characters could be
// interpreted by the terminal on paste (e.g. escape sequences, or a tab, which
// triggers completion in an interactive shell).
const UNSAFE_CONTROL_CHARS = /[\x00-\x09\x0b-\x1f\x7f-\x9f]/;

/**
 * Replaces control characters (except newline) with 3-digit octal escapes of
 * their UTF-8 bytes, as understood by `$'...'` and `printf`.
 */
export function escapeControlChars(value: string): string {
  return value.replace(new RegExp(UNSAFE_CONTROL_CHARS, "g"), (char) =>
    Array.from(
      new TextEncoder().encode(char),
      (byte) => `\\${byte.toString(8).padStart(3, "0")}`,
    ).join(""),
  );
}

/**
 * Quotes a value as a single, literal POSIX shell argument.
 *
 * Values with control characters use `$'...'` quoting (bash, zsh, ksh) so the
 * characters appear as escapes instead of being pasted raw into a terminal.
 * So do values with a line starting with `^`, which interactive bash rewrites
 * as a history substitution.
 */
export function shellQuote(value: string): string {
  if (!UNSAFE_CONTROL_CHARS.test(value) && !value.includes("\n^")) {
    return `'${value.replaceAll("'", "'\\''")}'`;
  }
  // bash 3.2 history expansion takes `\'` as the closing quote and then expands
  // any `!` after it, so neither may appear between the quotes.
  const escaped = value
    .replaceAll("\\", "\\134")
    .replaceAll("'", "\\047")
    .replaceAll("!", "\\041")
    .replaceAll("\n^", "\n\\136");
  return `$'${escapeControlChars(escaped)}'`;
}
