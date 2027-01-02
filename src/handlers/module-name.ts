/** Characters allowed in a handler's module name (`@handlers/<name>`). */
export const MODULE_NAME_PATTERN = /^[a-z0-9_-]+$/;

/** The prefix handler modules are imported with. */
export const HANDLER_MODULE_PREFIX = "@handlers/";

/**
 * Derives a module name from a handler's display name: lowercase, with every
 * run of other characters replaced by `-`. "Auth helpers" becomes
 * "auth-helpers". Falls back to "handler" if nothing is left.
 */
export function toModuleName(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "handler";
}

/**
 * Returns `base`, or `base-2`, `base-3`… if that name is already taken.
 */
export function uniqueModuleName(
  base: string,
  isTaken: (name: string) => boolean,
): string {
  if (!isTaken(base)) return base;
  for (let i = 2; ; i++) {
    const candidate = `${base}-${i}`;
    if (!isTaken(candidate)) return candidate;
  }
}
