import "@/server-only";

import { base64Schema } from "@/util/base64";
import { BODY_HEADERS } from "@/webhook-server/body-headers";
import type { HandlerResponse } from "@/webhook-server/schema";
import {
  createFolder,
  deleteEntry,
  fileExists,
  listFolder,
  moveEntry,
  readFile,
  statFile,
  writeFile,
} from "./model";
import { ROOT_PATH } from "./path";
import type { FileInfo } from "./schema";

export interface HandlerWriteOptions {
  contentType?: string;
}

/** The `files` global that handlers use. Base64 in and out, like `req.body`. */
export interface HandlerFiles {
  read(path: string): string | null;
  readText(path: string): string | null;
  write(path: string, base64: string, options?: HandlerWriteOptions): FileInfo;
  writeText(
    path: string,
    text: string,
    options?: HandlerWriteOptions,
  ): FileInfo;
  stat(path: string): FileInfo | null;
  list(folder?: string, options?: { recursive?: boolean }): FileInfo[];
  exists(path: string): boolean;
  createFolder(path: string): FileInfo;
  delete(path: string): boolean;
  move(from: string, to: string): FileInfo;
  /** HTTP handlers only. */
  serve?(path: string): boolean;
}

function decodeBase64(path: string, base64: unknown): Uint8Array {
  const parsed = base64Schema.safeParse(base64);
  if (!parsed.success) {
    throw new Error(
      `files.write(${JSON.stringify(path)}): content must be a base64 string. Use files.writeText for text.`,
    );
  }
  return Uint8Array.fromBase64(parsed.data);
}

/**
 * Builds the `files` global. With a response (HTTP handlers), it also has
 * `serve`, which sends a stored file as the response body.
 */
export function createHandlerFiles(resp?: HandlerResponse): HandlerFiles {
  const files: HandlerFiles = {
    read: (path) => readFile(path)?.content.toString("base64") ?? null,
    readText: (path) => readFile(path)?.content.toString("utf8") ?? null,
    write: (path, base64, options) =>
      writeFile(path, decodeBase64(path, base64), {
        contentType: options?.contentType,
      }),
    writeText: (path, text, options) => {
      if (typeof text !== "string") {
        throw new Error(
          `files.writeText(${JSON.stringify(path)}): content must be a string`,
        );
      }
      return writeFile(path, new TextEncoder().encode(text), {
        contentType: options?.contentType,
      });
    },
    stat: (path) => statFile(path),
    list: (folder = ROOT_PATH, options) =>
      listFolder(folder, { recursive: options?.recursive === true }),
    exists: (path) => fileExists(path),
    createFolder: (path) => createFolder(path),
    delete: (path) => deleteEntry(path) > 0,
    move: (from, to) => moveEntry(from, to),
  };
  if (resp) {
    files.serve = (path) => {
      const file = readFile(path);
      if (!file) return false;
      resp.body_raw = file.content.toString("base64");
      const contentType = file.info.content_type;
      if (Array.isArray(resp.headers)) {
        resp.headers = resp.headers.filter(
          ([name]) => !BODY_HEADERS.has(String(name).toLowerCase()),
        );
      } else {
        resp.headers = [];
      }
      if (contentType) resp.headers.push(["Content-Type", contentType]);
      return true;
    };
  }
  return files;
}
