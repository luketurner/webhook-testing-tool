import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { MAX_FILE_SIZE } from "@/config";
import { withAuth } from "@/auth/middleware";
import { fileController } from "./controller";
import { createFolder, readFile, statFile, writeFile } from "./model";

// Served through Bun's router, as the dashboard does.
let server: Bun.Server<undefined>;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    routes: {
      ...fileController,
      // The dashboard server wraps every controller method like this
      "/protected": withAuth(fileController["/api/files/content"].GET),
    },
  });
});
afterAll(() => {
  server.stop(true);
});

const request = (path: string, init?: RequestInit) =>
  fetch(new URL(path, server.url), init);
const q = (path: string) => `path=${encodeURIComponent(path)}`;
const post = (path: string, body: unknown) =>
  request(path, { method: "POST", body: JSON.stringify(body) });
const text = (value: string) => new TextEncoder().encode(value);

describe("GET /api/files", () => {
  test("lists a folder (root by default), and recursively on request", async () => {
    writeFile("/a/b.txt", text("b"));
    writeFile("/c.txt", text("c"));

    const root = await (await request("/api/files")).json();
    expect(root.map((e: { path: string }) => e.path)).toEqual(["/a", "/c.txt"]);
    expect(root[0]).not.toHaveProperty("content");

    const all = await (
      await request(`/api/files?${q("/")}&recursive=true`)
    ).json();
    expect(all).toHaveLength(3);
  });

  test("is 404 for a missing folder and 400 for a file or invalid path", async () => {
    writeFile("/f.txt", text(""));
    expect((await request(`/api/files?${q("/missing")}`)).status).toBe(404);
    const file = await request(`/api/files?${q("/f.txt")}`);
    expect(file.status).toBe(400);
    expect((await file.json()).error).toContain("is a file");
    const invalid = await request(`/api/files?${q("/a/../b")}`);
    expect(invalid.status).toBe(400);
    expect((await invalid.json()).error).toContain('".." segment');
  });
});

describe("GET /api/files/stat", () => {
  test("returns metadata, or 404", async () => {
    writeFile("/s.txt", text("abc"));
    const response = await request(`/api/files/stat?${q("/s.txt")}`);
    expect(await response.json()).toMatchObject({ path: "/s.txt", size: 3 });
    expect((await request(`/api/files/stat?${q("/nope")}`)).status).toBe(404);
  });
});

describe("/api/files/content", () => {
  test("PUT stores the raw body with its content type, GET downloads it", async () => {
    const bytes = new Uint8Array([0, 0x80, 0xff]);
    const put = await request(`/api/files/content?${q("/up/x.bin")}`, {
      method: "PUT",
      body: bytes,
      headers: { "Content-Type": "application/x-custom" },
    });
    expect(put.status).toBe(200);
    expect(await put.json()).toMatchObject({
      path: "/up/x.bin",
      size: 3,
      content_type: "application/x-custom",
    });

    const get = await request(`/api/files/content?${q("/up/x.bin")}`);
    expect(new Uint8Array(await get.arrayBuffer())).toEqual(bytes);
  });

  test("PUT without a Content-Type guesses from the name", async () => {
    await request(`/api/files/content?${q("/pic.png")}`, {
      method: "PUT",
      body: new Uint8Array([1]),
    });
    expect(statFile("/pic.png")?.content_type).toBe("image/png");
  });

  test("downloads are attachments that can't render on the dashboard's origin", async () => {
    writeFile("/evil.html", text("<script>alert(1)</script>"));
    const response = await request(`/api/files/content?${q("/evil.html")}`);
    expect(response.headers.get("content-type")).toBe(
      "application/octet-stream",
    );
    expect(response.headers.get("content-disposition")).toStartWith(
      'attachment; filename="evil.html"',
    );
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-security-policy")).toContain(
      "sandbox",
    );
  });

  test("GET is 404 for a folder or missing file", async () => {
    createFolder("/dir");
    expect((await request(`/api/files/content?${q("/dir")}`)).status).toBe(404);
    expect((await request(`/api/files/content?${q("/none")}`)).status).toBe(
      404,
    );
  });

  test("PUT over the size limit is 413", async () => {
    const response = await request(`/api/files/content?${q("/big")}`, {
      method: "PUT",
      body: new Uint8Array(MAX_FILE_SIZE + 1),
    });
    expect(response.status).toBe(413);
    expect((await response.json()).error).toContain("WTT_MAX_FILE_SIZE");
    expect(statFile("/big")).toBeNull();
  });

  test("PUT over a folder is 409", async () => {
    createFolder("/d");
    const response = await request(`/api/files/content?${q("/d")}`, {
      method: "PUT",
      body: "x",
    });
    expect(response.status).toBe(409);
  });
});

describe("folders, move, content type, delete", () => {
  test("POST /api/files/folders creates a folder, 409 if something is there", async () => {
    const created = await post("/api/files/folders", { path: "/n/m" });
    expect(created.status).toBe(201);
    expect(statFile("/n/m")?.kind).toBe("folder");
    expect((await post("/api/files/folders", { path: "/n/m" })).status).toBe(
      409,
    );
    expect((await post("/api/files/folders", { path: "" })).status).toBe(400);
  });

  test("POST /api/files/move moves, 409 over an existing entry", async () => {
    writeFile("/a.txt", text("a"));
    writeFile("/b.txt", text("b"));
    const moved = await post("/api/files/move", {
      from: "/a.txt",
      to: "/c/a.txt",
    });
    expect(moved.status).toBe(200);
    expect(readFile("/c/a.txt")?.content.toString()).toBe("a");
    expect(
      (await post("/api/files/move", { from: "/b.txt", to: "/c/a.txt" }))
        .status,
    ).toBe(409);
    expect(
      (await post("/api/files/move", { from: "/zzz", to: "/y" })).status,
    ).toBe(404);
  });

  test("PATCH /api/files changes the content type", async () => {
    writeFile("/t", text(""));
    const response = await request("/api/files", {
      method: "PATCH",
      body: JSON.stringify({ path: "/t", content_type: "text/plain" }),
    });
    expect(await response.json()).toMatchObject({ content_type: "text/plain" });
    const bad = await request("/api/files", {
      method: "PATCH",
      body: JSON.stringify({ path: "/t", content_type: "nope" }),
    });
    expect(bad.status).toBe(400);
  });

  test("DELETE /api/files deletes recursively, 404 if missing, 400 for the root", async () => {
    writeFile("/del/a.txt", text(""));
    writeFile("/del/b/c.txt", text(""));
    const response = await request(`/api/files?${q("/del")}`, {
      method: "DELETE",
    });
    expect(await response.json()).toEqual({ status: "ok", deleted_count: 4 });
    expect(
      (await request(`/api/files?${q("/del")}`, { method: "DELETE" })).status,
    ).toBe(404);
    expect(
      (await request(`/api/files?${q("/")}`, { method: "DELETE" })).status,
    ).toBe(400);
  });

  test("a body that isn't JSON is 400", async () => {
    const response = await request("/api/files/move", {
      method: "POST",
      body: "{",
    });
    expect(response.status).toBe(400);
  });
});

test("the dashboard requires a session", async () => {
  writeFile("/secret.txt", text("s"));
  const response = await request(`/protected?${q("/secret.txt")}`);
  expect(response.status).toBe(401);
});
