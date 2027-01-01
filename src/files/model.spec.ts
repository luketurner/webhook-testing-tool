import { describe, expect, test } from "bun:test";
import { appEvents, type FileEvent } from "@/db/events";
import { MAX_FILE_SIZE } from "@/config";
import { FileSystemError } from "./errors";
import {
  clearFiles,
  createFolder,
  deleteEntry,
  fileExists,
  listFolder,
  moveEntry,
  readFile,
  setContentType,
  statFile,
  writeFile,
} from "./model";
import { InvalidFilePathError } from "./path";

const text = (value: string) => new TextEncoder().encode(value);
const paths = (entries: { path: string }[]) => entries.map((e) => e.path);

function captureEvents() {
  const events: FileEvent[] = [];
  const listener = (event: FileEvent) => events.push(event);
  appEvents.on("file", listener);
  return { events, stop: () => appEvents.off("file", listener) };
}

describe("writeFile / readFile", () => {
  test("round-trips binary content and records metadata", () => {
    const bytes = new Uint8Array([0, 0x7f, 0x80, 0xff, 0x0a]);
    const info = writeFile("/bin/data.bin", bytes);
    expect(info).toMatchObject({
      path: "/bin/data.bin",
      name: "data.bin",
      kind: "file",
      size: 5,
      content_type: "application/octet-stream",
    });
    expect(info.created_at).toBeNumber();
    const file = readFile("/bin/data.bin");
    expect(new Uint8Array(file!.content)).toEqual(bytes);
    expect(file!.info).toEqual(info);
  });

  test("creates missing parent folders", () => {
    writeFile("a/b/c.txt", text("hi"));
    expect(statFile("/a")?.kind).toBe("folder");
    expect(statFile("/a/b")?.kind).toBe("folder");
    expect(listFolder("/a").map((e) => e.name)).toEqual(["b"]);
  });

  test("guesses the content type from the extension", () => {
    expect(writeFile("/x.png", text("")).content_type).toBe("image/png");
    expect(writeFile("/x.html", text("")).content_type).toStartWith(
      "text/html",
    );
    expect(writeFile("/x.pdf", text("")).content_type).toBe("application/pdf");
    expect(writeFile("/noext", text("")).content_type).toBe(
      "application/octet-stream",
    );
  });

  test("an explicit content type wins, and an overwrite keeps the current one", () => {
    writeFile("/doc", text("a"), { contentType: "text/markdown" });
    expect(statFile("/doc")?.content_type).toBe("text/markdown");
    const updated = writeFile("/doc", text("bb"));
    expect(updated.content_type).toBe("text/markdown");
    expect(updated.size).toBe(2);
    expect(readFile("/doc")!.content.toString()).toBe("bb");
  });

  test("an overwrite keeps created_at and replaces the content", async () => {
    const first = writeFile("/t.txt", text("one"));
    await Bun.sleep(5);
    const second = writeFile("/t.txt", text("two"));
    expect(second.created_at).toBe(first.created_at);
    expect(second.updated_at).toBeGreaterThan(first.updated_at);
    expect(readFile("/t.txt")!.content.toString()).toBe("two");
  });

  test("rejects an invalid content type", () => {
    expect(() =>
      writeFile("/a.txt", text(""), { contentType: "not a type" }),
    ).toThrow("Invalid content type");
  });

  test("refuses to write over a folder, or under a file", () => {
    createFolder("/dir");
    expect(() => writeFile("/dir", text("x"))).toThrow("/dir is a folder");
    writeFile("/file.txt", text("x"));
    expect(() => writeFile("/file.txt/inner", text("x"))).toThrow(
      "/file.txt is a file",
    );
    // Nothing was created by the failed write
    expect(fileExists("/file.txt/inner")).toBe(false);
  });

  test("refuses the root and invalid paths", () => {
    expect(() => writeFile("/", text("x"))).toThrow(FileSystemError);
    expect(() => writeFile("/a/../b", text("x"))).toThrow(InvalidFilePathError);
  });

  test("enforces WTT_MAX_FILE_SIZE", () => {
    expect(writeFile("/max", new Uint8Array(MAX_FILE_SIZE)).size).toBe(
      MAX_FILE_SIZE,
    );
    let error: unknown;
    try {
      writeFile("/big", new Uint8Array(MAX_FILE_SIZE + 1));
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(FileSystemError);
    expect((error as FileSystemError).code).toBe("too_large");
    expect((error as Error).message).toContain("WTT_MAX_FILE_SIZE");
    expect(fileExists("/big")).toBe(false);
  });

  test("readFile returns null for folders and missing paths", () => {
    createFolder("/f");
    expect(readFile("/f")).toBeNull();
    expect(readFile("/missing")).toBeNull();
  });
});

describe("statFile / fileExists", () => {
  test("the root always exists as a folder", () => {
    expect(statFile("/")).toMatchObject({ path: "/", kind: "folder" });
    expect(fileExists("/")).toBe(true);
  });

  test("returns null for missing paths", () => {
    expect(statFile("/nope")).toBeNull();
    expect(fileExists("/nope")).toBe(false);
  });
});

describe("listFolder", () => {
  test("lists one folder, folders first, then by name", () => {
    writeFile("/b.txt", text(""));
    writeFile("/a.txt", text(""));
    createFolder("/z");
    writeFile("/m/inner.txt", text(""));
    expect(paths(listFolder("/"))).toEqual(["/m", "/z", "/a.txt", "/b.txt"]);
  });

  test("recursive lists everything under the folder by path, and nothing beside it", () => {
    writeFile("/a/1.txt", text(""));
    writeFile("/a/b/2.txt", text(""));
    writeFile("/ab.txt", text(""));
    writeFile("/a0/x.txt", text(""));
    expect(paths(listFolder("/a", { recursive: true }))).toEqual([
      "/a/1.txt",
      "/a/b",
      "/a/b/2.txt",
    ]);
    expect(listFolder("/", { recursive: true })).toHaveLength(7);
  });

  test("a missing folder is empty; a file is an error", () => {
    expect(listFolder("/missing")).toEqual([]);
    writeFile("/f.txt", text(""));
    expect(() => listFolder("/f.txt")).toThrow("is a file");
  });
});

describe("createFolder", () => {
  test("creates parents and is idempotent", () => {
    const info = createFolder("/x/y");
    expect(info).toMatchObject({ path: "/x/y", kind: "folder", size: 0 });
    expect(createFolder("/x/y")).toEqual(info);
    expect(statFile("/x")?.kind).toBe("folder");
  });

  test("refuses a path that is a file", () => {
    writeFile("/f", text(""));
    expect(() => createFolder("/f")).toThrow("/f is a file");
  });
});

describe("deleteEntry", () => {
  test("deletes a folder recursively, and nothing beside it", () => {
    writeFile("/a/1.txt", text(""));
    writeFile("/a/b/2.txt", text(""));
    writeFile("/ab.txt", text(""));
    expect(deleteEntry("/a")).toBe(4);
    expect(paths(listFolder("/", { recursive: true }))).toEqual(["/ab.txt"]);
  });

  test("returns 0 for a missing path and refuses the root", () => {
    expect(deleteEntry("/missing")).toBe(0);
    expect(() => deleteEntry("/")).toThrow("Can't delete /");
  });
});

describe("moveEntry", () => {
  test("renames a file", () => {
    writeFile("/old.txt", text("x"), { contentType: "text/plain" });
    const moved = moveEntry("/old.txt", "/new.txt");
    expect(moved).toMatchObject({
      path: "/new.txt",
      name: "new.txt",
      content_type: "text/plain",
    });
    expect(fileExists("/old.txt")).toBe(false);
    expect(readFile("/new.txt")!.content.toString()).toBe("x");
  });

  test("moves a folder's whole subtree and creates missing parents", () => {
    writeFile("/src/a.txt", text("a"));
    writeFile("/src/deep/b.txt", text("b"));
    moveEntry("/src", "/dest/moved");
    expect(paths(listFolder("/", { recursive: true }))).toEqual([
      "/dest",
      "/dest/moved",
      "/dest/moved/a.txt",
      "/dest/moved/deep",
      "/dest/moved/deep/b.txt",
    ]);
    expect(paths(listFolder("/dest/moved/deep"))).toEqual([
      "/dest/moved/deep/b.txt",
    ]);
    expect(readFile("/dest/moved/deep/b.txt")!.content.toString()).toBe("b");
  });

  test("moves the subtree of a folder with non-BMP characters in its path", () => {
    writeFile("/😀/x", text("x"));
    writeFile("/😀/🎉/y", text("y"));

    moveEntry("/😀", "/b");

    expect(paths(listFolder("/", { recursive: true }))).toEqual([
      "/b",
      "/b/x",
      "/b/🎉",
      "/b/🎉/y",
    ]);
    expect(paths(listFolder("/b/🎉"))).toEqual(["/b/🎉/y"]);
  });

  test("refuses a move that would make a path inside the folder too long", () => {
    // 1019 UTF-16 code units, but fewer characters: "😀" is two units.
    const deep = `/a/${`${"😀".repeat(100)}/`.repeat(5)}${"x".repeat(11)}`;
    writeFile(deep, text("x"));

    expect(() => moveEntry("/a", "/abcdefg")).toThrow("longer than 1024");
    expect(fileExists(deep)).toBe(true);
    expect(fileExists("/abcdefg")).toBe(false);

    // Exactly at the limit is allowed.
    moveEntry("/a", "/abcdef");
    expect(readFile(`/abcdef${deep.slice(2)}`)).not.toBeNull();
  });

  test("never overwrites, and refuses moving a folder into itself", () => {
    writeFile("/a.txt", text(""));
    writeFile("/b.txt", text(""));
    expect(() => moveEntry("/a.txt", "/b.txt")).toThrow("already exists");
    createFolder("/f");
    expect(() => moveEntry("/f", "/f/inner")).toThrow("into itself");
    expect(() => moveEntry("/missing", "/x")).toThrow("doesn't exist");
    expect(() => moveEntry("/", "/x")).toThrow(FileSystemError);
  });
});

describe("setContentType", () => {
  test("changes a file's content type", () => {
    writeFile("/a.bin", text(""));
    expect(setContentType("/a.bin", "image/png").content_type).toBe(
      "image/png",
    );
  });

  test("refuses folders, missing files and invalid types", () => {
    createFolder("/f");
    expect(() => setContentType("/f", "text/plain")).toThrow("is a folder");
    expect(() => setContentType("/missing", "text/plain")).toThrow(
      "doesn't exist",
    );
    writeFile("/a", text(""));
    expect(() => setContentType("/a", "bad")).toThrow("Invalid content type");
  });
});

describe("events", () => {
  test("every change emits a file event", () => {
    const { events, stop } = captureEvents();
    writeFile("/a/b.txt", text(""));
    createFolder("/c");
    createFolder("/c"); // exists: no event
    moveEntry("/a", "/d");
    setContentType("/d/b.txt", "text/plain");
    deleteEntry("/d");
    deleteEntry("/missing"); // nothing deleted: no event
    clearFiles();
    stop();
    expect(events.map((e) => `${e.action} ${e.path}`)).toEqual([
      "written /a/b.txt",
      "written /c",
      "moved /a",
      "written /d/b.txt",
      "deleted /d",
      "deleted /",
    ]);
  });
});
