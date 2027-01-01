import { describe, expect, test } from "bun:test";
import type { HandlerResponse } from "@/webhook-server/schema";
import { createHandlerFiles } from "./handler-api";
import { readFile, statFile } from "./model";

const newResponse = (): HandlerResponse => ({
  status: 200,
  statusMessage: null,
  headers: [
    ["X-Keep", "1"],
    ["content-type", "text/plain"],
  ],
  body: null,
});

describe("createHandlerFiles", () => {
  test("write/read round-trip base64 content", () => {
    const files = createHandlerFiles();
    const bytes = new Uint8Array([0, 1, 0xfe, 0xff]);
    const info = files.write("/data/x.bin", bytes.toBase64());
    expect(info).toMatchObject({ path: "/data/x.bin", size: 4 });
    expect(files.read("/data/x.bin")).toBe(bytes.toBase64());
    expect(files.read("/missing")).toBeNull();
  });

  test("writeText/readText round-trip UTF-8 text with a content type", () => {
    const files = createHandlerFiles();
    files.writeText("/notes.md", "héllo ✓", { contentType: "text/markdown" });
    expect(files.readText("/notes.md")).toBe("héllo ✓");
    expect(files.stat("/notes.md")?.content_type).toBe("text/markdown");
  });

  test("write rejects content that isn't base64", () => {
    const files = createHandlerFiles();
    expect(() => files.write("/a.txt", "not base64!")).toThrow(
      "content must be a base64 string",
    );
    expect(statFile("/a.txt")).toBeNull();
  });

  test("list, exists, createFolder, move and delete", () => {
    const files = createHandlerFiles();
    files.writeText("/up/a.txt", "a");
    files.createFolder("/up/empty");
    expect(files.exists("/up/a.txt")).toBe(true);
    expect(files.list("/up").map((e) => e.name)).toEqual(["empty", "a.txt"]);
    expect(files.list().map((e) => e.path)).toEqual(["/up"]);
    expect(files.list("/", { recursive: true })).toHaveLength(3);
    expect(files.move("/up/a.txt", "/up/b.txt").path).toBe("/up/b.txt");
    expect(files.delete("/up")).toBe(true);
    expect(files.delete("/up")).toBe(false);
    expect(files.list("/up")).toEqual([]);
  });

  test("only HTTP handlers get serve", () => {
    expect(createHandlerFiles().serve).toBeUndefined();
    expect(createHandlerFiles(newResponse()).serve).toBeFunction();
  });

  test("serve sets the body and replaces Content-Type", () => {
    const resp = newResponse();
    const files = createHandlerFiles(resp);
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);
    files.write("/img/logo.png", png.toBase64());

    expect(files.serve!("/img/logo.png")).toBe(true);
    expect(resp.body_raw).toBe(png.toBase64());
    expect(resp.headers).toEqual([
      ["X-Keep", "1"],
      ["Content-Type", "image/png"],
    ]);
  });

  test("serve drops headers that described the previous body", () => {
    const resp = newResponse();
    resp.headers = [
      ["X-Keep", "1"],
      ["Content-Encoding", "gzip"],
      ["content-length", "999"],
      ["ETag", '"abc"'],
      ["Last-Modified", "Thu, 01 Jan 2026 00:00:00 GMT"],
      ["Content-Disposition", "attachment"],
    ];
    const files = createHandlerFiles(resp);
    files.writeText("/a.txt", "a");

    expect(files.serve!("/a.txt")).toBe(true);
    expect(resp.headers).toEqual([
      ["X-Keep", "1"],
      ["Content-Type", "text/plain;charset=utf-8"],
    ]);
  });

  test("serve returns false and leaves resp alone for a missing file or folder", () => {
    const resp = newResponse();
    const files = createHandlerFiles(resp);
    files.createFolder("/dir");
    expect(files.serve!("/missing.png")).toBe(false);
    expect(files.serve!("/dir")).toBe(false);
    expect(resp).toEqual(newResponse());
  });

  test("errors carry the file system's message", () => {
    const files = createHandlerFiles();
    expect(() => files.read("/a/../b")).toThrow('".." segment');
    files.createFolder("/f");
    expect(() => files.writeText("/f", "x")).toThrow("/f is a folder");
    expect(readFile("/f")).toBeNull();
  });
});
