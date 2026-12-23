// Only printable ASCII and newlines are safe to paste. A terminal or shell could
// interpret other characters: escape sequences, a tab (which triggers completion
// in an interactive shell) or, in bash 3.2 without a UTF-8 locale, the bytes of
// a non-ASCII character (which readline reads as Meta keys).
const UNSAFE_CHARS = /[\x00-\x09\x0b-\x1f\x7f-\u{10ffff}]/u;

/**
 * Replaces everything but printable ASCII and newlines with 3-digit octal
 * escapes of its UTF-8 bytes, as understood by `$'...'` and `printf`.
 */
export function escapeUnsafeChars(value: string): string {
  return value.replace(new RegExp(UNSAFE_CHARS, "gu"), (char) =>
    Array.from(
      new TextEncoder().encode(char),
      (byte) => `\\${byte.toString(8).padStart(3, "0")}`,
    ).join(""),
  );
}

/**
 * Quotes a value as a single, literal POSIX shell argument.
 *
 * Values with control or non-ASCII characters use `$'...'` quoting (bash, zsh,
 * ksh) so the characters appear as escapes instead of being pasted raw into a
 * terminal. So do values with a line starting with `^`, which interactive bash
 * rewrites as a history substitution.
 */
export function shellQuote(value: string): string {
  if (!UNSAFE_CHARS.test(value) && !value.includes("\n^")) {
    return `'${value.replaceAll("'", "'\\''")}'`;
  }
  // bash 3.2 history expansion takes `\'` as the closing quote and then expands
  // any `!` after it, so neither may appear between the quotes.
  const escaped = value
    .replaceAll("\\", "\\134")
    .replaceAll("'", "\\047")
    .replaceAll("!", "\\041")
    .replaceAll("\n^", "\n\\136");
  return `$'${escapeUnsafeChars(escaped)}'`;
}
