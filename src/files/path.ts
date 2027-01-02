import { z } from "zod/v4";

/** Longest accepted path, and longest accepted name within it. */
export const MAX_PATH_LENGTH = 1024;
export const MAX_NAME_LENGTH = 255;

export const ROOT_PATH = "/";

/** A path that invalid input can't become: normalizeFilePath throws. */
export class InvalidFilePathError extends Error {
  constructor(path: unknown, reason: string) {
    super(`Invalid file path ${JSON.stringify(path)}: ${reason}`);
    this.name = "InvalidFilePathError";
  }
}

const CONTROL_CHARACTERS = /[\x00-\x1f\x7f]/;

/**
 * Normalizes a file system path to its canonical form: absolute, POSIX-style,
 * NFC, and without a trailing slash (except the root, "/"). A missing leading
 * slash is added. Throws InvalidFilePathError for "." or ".." segments, empty
 * segments ("//"), control characters, and over-long paths or names.
 */
export function normalizeFilePath(input: unknown): string {
  if (typeof input !== "string") {
    throw new InvalidFilePathError(input, "must be a string");
  }
  if (input.length === 0) {
    throw new InvalidFilePathError(input, "must not be empty");
  }
  if (!input.isWellFormed()) {
    throw new InvalidFilePathError(input, "contains an unpaired surrogate");
  }
  if (CONTROL_CHARACTERS.test(input)) {
    throw new InvalidFilePathError(input, "contains a control character");
  }
  let path = input.normalize("NFC");
  if (!path.startsWith("/")) path = `/${path}`;
  if (path.includes("//")) {
    throw new InvalidFilePathError(input, "contains an empty segment (//)");
  }
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  if (path === ROOT_PATH) return path;
  if (path.length > MAX_PATH_LENGTH) {
    throw new InvalidFilePathError(
      input,
      `is longer than ${MAX_PATH_LENGTH} characters`,
    );
  }
  for (const segment of path.slice(1).split("/")) {
    if (segment === "") {
      throw new InvalidFilePathError(input, "contains an empty segment (//)");
    }
    if (segment === "." || segment === "..") {
      throw new InvalidFilePathError(input, `contains a "${segment}" segment`);
    }
    if (segment.length > MAX_NAME_LENGTH) {
      throw new InvalidFilePathError(
        input,
        `has a name longer than ${MAX_NAME_LENGTH} characters`,
      );
    }
  }
  return path;
}

/** A normalized path, for API input. Invalid paths are validation errors. */
export const filePathSchema = z.string().transform((value, ctx) => {
  try {
    return normalizeFilePath(value);
  } catch (error) {
    ctx.addIssue({
      code: "custom",
      message: error instanceof Error ? error.message : String(error),
    });
    return z.NEVER;
  }
});

/** The folder that contains a normalized path. The root has no parent. */
export function parentOf(path: string): string | null {
  if (path === ROOT_PATH) return null;
  const index = path.lastIndexOf("/");
  return index === 0 ? ROOT_PATH : path.slice(0, index);
}

/** The last segment of a normalized path ("" for the root). */
export function basename(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

/** Joins a normalized folder path and a name or relative path. */
export function joinPath(folder: string, name: string): string {
  return normalizeFilePath(
    folder === ROOT_PATH ? `/${name}` : `${folder}/${name}`,
  );
}

/** Whether `path` is `ancestor` or inside it. Both must be normalized. */
export function isWithin(path: string, ancestor: string): boolean {
  if (ancestor === ROOT_PATH) return true;
  return path === ancestor || path.startsWith(`${ancestor}/`);
}

/** Every folder above a normalized path, outermost first, without the root. */
export function ancestorsOf(path: string): string[] {
  const result: string[] = [];
  for (let parent = parentOf(path); parent && parent !== ROOT_PATH;) {
    result.unshift(parent);
    parent = parentOf(parent);
  }
  return result;
}
