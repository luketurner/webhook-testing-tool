import { describe, expect, test } from "bun:test";
import type { KVList } from "@/util/kv-list";
import { parseMultipart } from "./parse-multipart";

// A PNG header: bytes above 0x7F that a text-based parser would corrupt.
const PNG = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff, 0xfe, 0x80,
]);

async function encode(form: FormData) {
  const request = new Request("http://localhost/", {
    method: "POST",
    body: form,
  });
  const headers: KVList<string> = [
    ["Content-Type", request.headers.get("content-type")!],
  ];
  const body = new Uint8Array(await request.arrayBuffer()).toBase64();
  return { headers, body };
}

describe("parseMultipart", () => {
  test("returns fields and binary files intact", async () => {
    const form = new FormData();
    form.append("title", "Q3 report");
    form.append("file", new File([PNG], "logo.png", { type: "image/png" }));
    form.append(
      "doc",
      new File(["%PDF-1.7"], "r.pdf", { type: "application/pdf" }),
    );

    const result = await parseMultipart(await encode(form));

    expect(result?.fields).toEqual({ title: "Q3 report" });
    expect(result?.files).toHaveLength(2);
    const [png, pdf] = result!.files;
    expect(png).toMatchObject({
      field: "file",
      filename: "logo.png",
      contentType: "image/png",
      size: PNG.byteLength,
    });
    expect(Uint8Array.fromBase64(png.content)).toEqual(PNG);
    expect(pdf).toMatchObject({ field: "doc", contentType: "application/pdf" });
    expect(atob(pdf.content)).toBe("%PDF-1.7");
  });

  test("a repeated field keeps its last value", async () => {
    const form = new FormData();
    form.append("tag", "a");
    form.append("tag", "b");
    expect((await parseMultipart(await encode(form)))?.fields).toEqual({
      tag: "b",
    });
  });

  test('skips an empty file input, and names an unnamed file ""', async () => {
    const part = (name: string, content: string) =>
      `--xyz\r\nContent-Disposition: form-data; name="${name}"; filename=""\r\nContent-Type: application/octet-stream\r\n\r\n${content}\r\n`;
    const result = await parseMultipart({
      headers: [["Content-Type", "multipart/form-data; boundary=xyz"]],
      body: btoa(`${part("empty", "")}${part("unnamed", "hi")}--xyz--\r\n`),
    });

    expect(result?.fields).toEqual({});
    expect(result?.files).toMatchObject([
      { field: "unnamed", filename: "", size: 2 },
    ]);
  });

  test("returns null for other content types or no content type", async () => {
    expect(
      await parseMultipart({
        headers: [["Content-Type", "application/json"]],
        body: btoa("{}"),
      }),
    ).toBeNull();
    expect(await parseMultipart({ headers: [], body: null })).toBeNull();
  });

  test("throws for a body that isn't valid multipart", async () => {
    await expect(
      parseMultipart({
        headers: [["content-type", "multipart/form-data; boundary=xyz"]],
        body: btoa("not multipart at all"),
      }),
    ).rejects.toThrow("isn't valid multipart/form-data");
  });
});
