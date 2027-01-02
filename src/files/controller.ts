import "@/server-only";
import { z } from "zod/v4";
import { MAX_FILE_SIZE } from "@/config";
import { formatByteSize } from "@/util/byte-size";
import { downloadResponse } from "@/util/download-response";
import { FileSystemError, fileSystemErrorStatus } from "./errors";
import {
  createFolder,
  deleteEntry,
  listFolder,
  moveEntry,
  readFile,
  setContentType,
  statFile,
  writeFile,
} from "./model";
import { filePathSchema, InvalidFilePathError } from "./path";

const pathBodySchema = z.object({ path: filePathSchema });
const moveBodySchema = z.object({ from: filePathSchema, to: filePathSchema });
const contentTypeBodySchema = z.object({
  path: filePathSchema,
  content_type: z.string(),
});

const errorResponse = (status: number, error: string) =>
  Response.json({ error }, { status });

/** Turns file system and validation errors into JSON error responses. */
async function handle(
  run: () => Response | Promise<Response>,
): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof FileSystemError) {
      return errorResponse(fileSystemErrorStatus(error.code), error.message);
    }
    if (error instanceof InvalidFilePathError) {
      return errorResponse(400, error.message);
    }
    if (error instanceof z.ZodError) {
      return errorResponse(
        400,
        error.issues.map((issue) => issue.message).join("; "),
      );
    }
    if (error instanceof SyntaxError) {
      return errorResponse(400, "The request body isn't valid JSON");
    }
    throw error;
  }
}

/** The `path` query parameter, normalized. Defaults to the root. */
function queryPath(req: Request): string {
  return filePathSchema.parse(new URL(req.url).searchParams.get("path") ?? "/");
}

const notFound = (path: string) => errorResponse(404, `${path} doesn't exist`);

export const fileController = {
  "/api/files": {
    /** Lists a folder: `?path=/folder&recursive=true`. */
    GET: (req: Request) =>
      handle(() => {
        const path = queryPath(req);
        const info = statFile(path);
        if (!info) return notFound(path);
        const recursive =
          new URL(req.url).searchParams.get("recursive") === "true";
        return Response.json(listFolder(path, { recursive }));
      }),
    /** Changes a file's content type: `{ path, content_type }`. */
    PATCH: (req: Request) =>
      handle(async () => {
        const body = contentTypeBodySchema.parse(await req.json());
        return Response.json(setContentType(body.path, body.content_type));
      }),
    /** Deletes a file or a folder and everything in it: `?path=`. */
    DELETE: (req: Request) =>
      handle(() => {
        const path = queryPath(req);
        const deleted = deleteEntry(path);
        if (deleted === 0) return notFound(path);
        return Response.json({ status: "ok", deleted_count: deleted });
      }),
  },
  "/api/files/stat": {
    GET: (req: Request) =>
      handle(() => {
        const path = queryPath(req);
        const info = statFile(path);
        return info ? Response.json(info) : notFound(path);
      }),
  },
  "/api/files/content": {
    /** Downloads a file. Always as an attachment, never rendered. */
    GET: (req: Request) =>
      handle(() => {
        const path = queryPath(req);
        const file = readFile(path);
        if (!file) return notFound(path);
        return downloadResponse(file.content, file.info.name);
      }),
    /**
     * Creates or replaces a file with the raw request body. The Content-Type
     * header, if any, becomes the file's content type.
     */
    PUT: (req: Request) =>
      handle(async () => {
        const path = queryPath(req);
        // Refuse an oversized upload before reading it; writeFile checks the
        // actual size either way.
        if (Number(req.headers.get("content-length")) > MAX_FILE_SIZE) {
          throw new FileSystemError(
            "too_large",
            `Can't write ${path}: it's over the ${formatByteSize(MAX_FILE_SIZE)} (${MAX_FILE_SIZE} bytes) limit (WTT_MAX_FILE_SIZE)`,
          );
        }
        const content = new Uint8Array(await req.arrayBuffer());
        const contentType = req.headers.get("content-type");
        return Response.json(
          writeFile(path, content, { contentType: contentType || undefined }),
        );
      }),
  },
  "/api/files/folders": {
    POST: (req: Request) =>
      handle(async () => {
        const { path } = pathBodySchema.parse(await req.json());
        if (statFile(path)) {
          throw new FileSystemError("conflict", `${path} already exists`);
        }
        return Response.json(createFolder(path), { status: 201 });
      }),
  },
  "/api/files/move": {
    POST: (req: Request) =>
      handle(async () => {
        const { from, to } = moveBodySchema.parse(await req.json());
        return Response.json(moveEntry(from, to));
      }),
  },
};
