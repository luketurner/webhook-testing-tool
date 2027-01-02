import "@/server-only";

import { db } from "@/db";
import { broadcastEvent } from "@/db/events";
import { MAX_FILE_SIZE } from "@/config";
import { now } from "@/util/datetime";
import { formatByteSize } from "@/util/byte-size";
import { guessContentType } from "./content-type";
import { FileSystemError } from "./errors";
import {
  ancestorsOf,
  basename,
  isWithin,
  MAX_PATH_LENGTH,
  normalizeFilePath,
  parentOf,
  ROOT_PATH,
} from "./path";
import { contentTypeSchema, fileInfoSchema, type FileInfo } from "./schema";

// AIDEV-NOTE: Every public function takes paths as given by the caller and
// normalizes them itself, so invalid paths always fail the same way.

const tableName = "files";
const columns = `"path", "kind", "content_type", "size", "created_at", "updated_at"`;

interface FileRow {
  path: string;
  kind: string;
  content_type: string | null;
  size: number;
  created_at: number;
  updated_at: number;
}

function toInfo(row: FileRow): FileInfo {
  return fileInfoSchema.parse({ ...row, name: basename(row.path) });
}

const ROOT_INFO = (): FileInfo =>
  fileInfoSchema.parse({
    path: ROOT_PATH,
    name: "",
    kind: "folder",
    content_type: null,
    size: 0,
    created_at: 0,
    updated_at: 0,
  });

function parseContentType(contentType: string): string {
  const result = contentTypeSchema.safeParse(contentType);
  if (!result.success) {
    throw new FileSystemError(
      "invalid",
      `Invalid content type ${JSON.stringify(contentType)}: enter a MIME type like text/plain or image/png`,
    );
  }
  return result.data;
}

// AIDEV-NOTE: src/db imports this module (for resetDb) before `db` exists, so
// transactions are created when called, not at module load.
function transaction<A extends unknown[], R>(
  run: (...args: A) => R,
): (...args: A) => R {
  return (...args) => db.transaction(run)(...args);
}

/** The last character code after "/", for range queries over a subtree. */
const AFTER_SLASH = String.fromCharCode("/".charCodeAt(0) + 1);

function getRow(path: string): FileRow | null {
  return db
    .query<FileRow, { path: string }>(
      `select ${columns} from "${tableName}" where path = $path;`,
    )
    .get({ path });
}

/** Metadata for a file or folder, or null if nothing is at the path. */
export function statFile(path: string): FileInfo | null {
  const normalized = normalizeFilePath(path);
  if (normalized === ROOT_PATH) return ROOT_INFO();
  const row = getRow(normalized);
  return row ? toInfo(row) : null;
}

export function fileExists(path: string): boolean {
  return statFile(path) !== null;
}

/** A file's metadata and content, or null if there's no file at the path. */
export function readFile(
  path: string,
): { info: FileInfo; content: Buffer<ArrayBuffer> } | null {
  const normalized = normalizeFilePath(path);
  const row = db
    .query<FileRow & { content: Uint8Array | null }, { path: string }>(
      `select ${columns}, "content" from "${tableName}" where path = $path and kind = 'file';`,
    )
    .get({ path: normalized });
  if (!row) return null;
  const { content, ...info } = row;
  return { info: toInfo(info), content: Buffer.from(content ?? []) };
}

/**
 * The entries in a folder, folders first, then by name. With `recursive`,
 * everything under the folder, by path. A folder that doesn't exist is empty.
 */
export function listFolder(
  path: string,
  { recursive = false }: { recursive?: boolean } = {},
): FileInfo[] {
  const folder = normalizeFilePath(path);
  const info = statFile(folder);
  if (info?.kind === "file") {
    throw new FileSystemError("invalid", `${folder} is a file, not a folder`);
  }
  if (recursive) {
    const prefix = folder === ROOT_PATH ? "/" : `${folder}/`;
    const end = folder === ROOT_PATH ? AFTER_SLASH : `${folder}${AFTER_SLASH}`;
    return db
      .query<FileRow, { prefix: string; end: string }>(
        `select ${columns} from "${tableName}" where path >= $prefix and path < $end order by path;`,
      )
      .all({ prefix, end })
      .map(toInfo);
  }
  return db
    .query<FileRow, { parent: string }>(
      `select ${columns} from "${tableName}" where parent = $parent order by kind = 'file', path;`,
    )
    .all({ parent: folder })
    .map(toInfo);
}

/** Creates any missing folders above `path`. Runs inside a transaction. */
function ensureParentFolders(path: string, timestamp: number): void {
  for (const folder of ancestorsOf(path)) {
    const existing = getRow(folder);
    if (existing?.kind === "file") {
      throw new FileSystemError(
        "conflict",
        `Can't create ${path}: ${folder} is a file`,
      );
    }
    if (!existing) insertFolder(folder, timestamp);
  }
}

function insertFolder(path: string, timestamp: number): void {
  db.query(
    `insert into "${tableName}" (path, parent, kind, size, created_at, updated_at) values ($path, $parent, 'folder', 0, $timestamp, $timestamp);`,
  ).run({ path, parent: parentOf(path)!, timestamp });
}

export interface WriteFileOptions {
  /** Defaults to the file's current content type, or one guessed from its name. */
  contentType?: string | null;
}

const writeTransaction = transaction(
  (path: string, content: Uint8Array, contentType: string | null) => {
    const timestamp = now();
    const existing = getRow(path);
    if (existing?.kind === "folder") {
      throw new FileSystemError("conflict", `${path} is a folder`);
    }
    ensureParentFolders(path, timestamp);
    const type =
      contentType || existing?.content_type || guessContentType(basename(path));
    return db
      .query<FileRow, Record<string, string | number | Uint8Array>>(
        `insert into "${tableName}" (path, parent, kind, content_type, size, created_at, updated_at, content)
         values ($path, $parent, 'file', $type, $size, $timestamp, $timestamp, $content)
         on conflict (path) do update set content_type = $type, size = $size, updated_at = $timestamp, content = $content
         returning ${columns};`,
      )
      .get({
        path,
        parent: parentOf(path)!,
        type,
        size: content.byteLength,
        timestamp,
        content,
      })!;
  },
);

/**
 * Creates or replaces a file, creating any missing parent folders. Throws if
 * the path (or a folder above it) is a folder (or a file), or the content is
 * over WTT_MAX_FILE_SIZE.
 */
export function writeFile(
  path: string,
  content: Uint8Array,
  { contentType }: WriteFileOptions = {},
): FileInfo {
  const normalized = normalizeFilePath(path);
  if (normalized === ROOT_PATH) {
    throw new FileSystemError("invalid", "Can't write to /, it's a folder");
  }
  if (content.byteLength > MAX_FILE_SIZE) {
    throw new FileSystemError(
      "too_large",
      `Can't write ${normalized}: ${content.byteLength} bytes is over the ${formatByteSize(MAX_FILE_SIZE)} (${MAX_FILE_SIZE} bytes) limit (WTT_MAX_FILE_SIZE)`,
    );
  }
  const type = contentType ? parseContentType(contentType) : null;
  const info = toInfo(writeTransaction(normalized, content, type));
  broadcastEvent("file", { action: "written", path: normalized });
  return info;
}

const createFolderTransaction = transaction((path: string) => {
  const existing = getRow(path);
  if (existing?.kind === "file") {
    throw new FileSystemError("conflict", `${path} is a file`);
  }
  if (existing) return { row: existing, created: false };
  const timestamp = now();
  ensureParentFolders(path, timestamp);
  insertFolder(path, timestamp);
  return { row: getRow(path)!, created: true };
});

/** Creates a folder and any missing parents. Does nothing if it exists. */
export function createFolder(path: string): FileInfo {
  const normalized = normalizeFilePath(path);
  if (normalized === ROOT_PATH) return ROOT_INFO();
  const { row, created } = createFolderTransaction(normalized);
  if (created) broadcastEvent("file", { action: "written", path: normalized });
  return toInfo(row);
}

/**
 * Deletes a file, or a folder and everything in it. Returns how many entries
 * were deleted (0 if nothing was at the path).
 */
export function deleteEntry(path: string): number {
  const normalized = normalizeFilePath(path);
  if (normalized === ROOT_PATH) {
    throw new FileSystemError("invalid", "Can't delete /");
  }
  const { changes } = db
    .query(
      `delete from "${tableName}" where path = $path or (path >= $prefix and path < $end);`,
    )
    .run({
      path: normalized,
      prefix: `${normalized}/`,
      end: `${normalized}${AFTER_SLASH}`,
    });
  if (changes > 0) {
    broadcastEvent("file", { action: "deleted", path: normalized });
  }
  return changes;
}

const moveTransaction = transaction((from: string, to: string) => {
  const source = getRow(from);
  if (!source) throw new FileSystemError("not_found", `${from} doesn't exist`);
  if (getRow(to)) throw new FileSystemError("conflict", `${to} already exists`);
  const descendants = {
    prefix: `${from}/`,
    end: `${from}${AFTER_SLASH}`,
  };
  // Measured here, like normalizeFilePath does: SQL's length() counts
  // characters, not UTF-16 code units.
  const tooLong = db
    .query<{ path: string }, typeof descendants>(
      `select path from "${tableName}" where path >= $prefix and path < $end;`,
    )
    .all(descendants)
    .some(
      ({ path }) => to.length + path.length - from.length > MAX_PATH_LENGTH,
    );
  if (tooLong) {
    throw new FileSystemError(
      "invalid",
      `Can't move ${from} to ${to}: a path inside it would be longer than ${MAX_PATH_LENGTH} characters`,
    );
  }
  const timestamp = now();
  ensureParentFolders(to, timestamp);
  // Descendants first: their new parent is a path computed the same way.
  // The offset is measured in SQL because substr counts characters, not the
  // UTF-16 code units of `from.length`.
  db.query(
    `update "${tableName}"
     set path = $to || substr(path, length($from) + 1),
         parent = $to || substr(parent, length($from) + 1)
     where path >= $prefix and path < $end;`,
  ).run({ to, from, ...descendants });
  return db
    .query<FileRow, Record<string, string | number>>(
      `update "${tableName}" set path = $to, parent = $parent, updated_at = $timestamp where path = $from returning ${columns};`,
    )
    .get({ from, to, parent: parentOf(to)!, timestamp })!;
});

/**
 * Moves or renames a file or folder (with everything in it). Creates missing
 * parent folders of the destination. Never overwrites: throws if something is
 * already at `to`.
 */
export function moveEntry(from: string, to: string): FileInfo {
  const source = normalizeFilePath(from);
  const target = normalizeFilePath(to);
  if (source === ROOT_PATH || target === ROOT_PATH) {
    throw new FileSystemError("invalid", "Can't move / or move over it");
  }
  if (source === target) {
    throw new FileSystemError("conflict", `${target} already exists`);
  }
  if (isWithin(target, source)) {
    throw new FileSystemError(
      "invalid",
      `Can't move ${source} into itself (${target})`,
    );
  }
  const info = toInfo(moveTransaction(source, target));
  broadcastEvent("file", { action: "moved", path: source });
  return info;
}

/** Changes a file's content type. */
export function setContentType(path: string, contentType: string): FileInfo {
  const normalized = normalizeFilePath(path);
  const type = parseContentType(contentType);
  const existing = normalized === ROOT_PATH ? null : getRow(normalized);
  if (!existing) {
    throw new FileSystemError("not_found", `${normalized} doesn't exist`);
  }
  if (existing.kind !== "file") {
    throw new FileSystemError("invalid", `${normalized} is a folder`);
  }
  const row = db
    .query<FileRow, Record<string, string | number>>(
      `update "${tableName}" set content_type = $contentType, updated_at = $timestamp where path = $path returning ${columns};`,
    )
    .get({ path: normalized, contentType: type, timestamp: now() })!;
  broadcastEvent("file", { action: "written", path: normalized });
  return toInfo(row);
}

/** Deletes every file and folder. */
export function clearFiles(): number {
  const { changes } = db.run(`delete from "${tableName}"`);
  if (changes > 0) broadcastEvent("file", { action: "deleted", path: "/" });
  return changes;
}
