export type FileSystemErrorCode =
  "invalid" | "not_found" | "conflict" | "too_large";

/**
 * A file system operation that can't be done, e.g. writing over a folder. The
 * message is meant for whoever asked for the operation (a handler, the
 * dashboard, an MCP client).
 */
export class FileSystemError extends Error {
  readonly code: FileSystemErrorCode;
  constructor(code: FileSystemErrorCode, message: string) {
    super(message);
    this.name = "FileSystemError";
    this.code = code;
  }
}

/** HTTP status for an error from the file system API. */
export function fileSystemErrorStatus(code: FileSystemErrorCode): number {
  switch (code) {
    case "invalid":
      return 400;
    case "not_found":
      return 404;
    case "conflict":
      return 409;
    case "too_large":
      return 413;
  }
}
