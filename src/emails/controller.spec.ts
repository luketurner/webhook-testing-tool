import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "@/util/uuid";
import { emailController } from "./controller";
import { getAllEmails, getEmail } from "./model";
import { insertEmail, MULTIPART_EMAIL, PNG_BASE64 } from "./test-fixtures";

// Served through Bun's router so route params are matched and decoded for real.
let server: Bun.Server<undefined>;

beforeAll(() => {
  server = Bun.serve({ port: 0, routes: emailController });
});
afterAll(() => {
  server.stop(true);
});

const request = (path: string, init?: RequestInit) =>
  fetch(new URL(path, server.url), init);
const send = (method: string, path: string, body: unknown) =>
  request(path, { method, body: JSON.stringify(body) });

describe("GET /api/emails", () => {
  test("lists emails, with archived ones on request", async () => {
    const email = insertEmail();
    await send("PATCH", `/api/emails/${insertEmail().id}`, {
      archived_timestamp: 1,
    });

    expect(await (await request("/api/emails")).json()).toEqual([email]);
    const all = await (
      await request("/api/emails?includeArchived=true")
    ).json();
    expect(all).toHaveLength(2);
  });
});

describe("/api/emails/:id", () => {
  test("GET returns the email with its parsed content", async () => {
    const email = insertEmail();
    const response = await request(`/api/emails/${email.id}`);
    expect(response.status).toBe(200);
    const detail = await response.json();
    expect(detail).toMatchObject(email);
    expect(detail.html).toContain("data:image/png;base64,");
    expect(detail.attachments).toHaveLength(2);
    expect(detail).not.toHaveProperty("raw");
  });

  test("PATCH archives and unarchives", async () => {
    const { id } = insertEmail();
    await send("PATCH", `/api/emails/${id}`, { archived_timestamp: 1 });
    expect(getEmail(id)?.archived_timestamp).toBeNumber();
    await send("PATCH", `/api/emails/${id}`, { archived_timestamp: null });
    expect(getEmail(id)?.archived_timestamp).toBeNull();
  });

  test("DELETE deletes the email", async () => {
    const { id } = insertEmail();
    await request(`/api/emails/${id}`, { method: "DELETE" });
    expect(getEmail(id)).toBeNull();
  });

  test.each([
    ["GET", ""],
    ["GET", "/raw"],
    ["GET", "/attachments/0"],
    ["PATCH", ""],
  ])("%s /api/emails/:id%s is 404 for an unknown id", async (method, path) => {
    const body = method === "PATCH" ? "{}" : undefined;
    for (const id of [randomUUID(), "nope"]) {
      const response = await request(`/api/emails/${id}${path}`, {
        method,
        body,
      });
      expect(response.status).toBe(404);
    }
  });
});

describe("downloads", () => {
  function expectSafeDownload(response: Response) {
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "application/octet-stream",
    );
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-disposition")).toStartWith(
      "attachment; ",
    );
  }

  test("raw returns the exact message", async () => {
    const { id } = insertEmail();
    const response = await request(`/api/emails/${id}/raw`);
    expectSafeDownload(response);
    expect(response.headers.get("content-disposition")).toContain(`${id}.eml`);
    expect(Buffer.from(await response.arrayBuffer())).toEqual(MULTIPART_EMAIL);
  });

  test("an HTML attachment is not served as HTML", async () => {
    const { id } = insertEmail();
    const response = await request(`/api/emails/${id}/attachments/1`);
    expectSafeDownload(response);
    expect(response.headers.get("content-disposition")).toBe(
      `attachment; filename="r_sum_.html"; filename*=UTF-8''r%C3%A9sum%C3%A9.html`,
    );
    expect(await response.text()).toBe("<script>alert(1)</script>");
  });

  test("a hostile filename can't break out of the header", async () => {
    const raw = Buffer.from(
      [
        "Content-Type: application/pdf",
        `Content-Disposition: attachment; filename*=UTF-8''..%2Fa%22%0D%0AX-Evil%3A%201%27.pdf`,
        "",
        "x",
      ].join("\r\n"),
    );
    const { id } = insertEmail({}, raw);
    const response = await request(`/api/emails/${id}/attachments/0`);
    expectSafeDownload(response);
    expect(response.headers.has("x-evil")).toBe(false);
    const disposition = response.headers.get("content-disposition") ?? "";
    expect(disposition.match(/"/g)).toHaveLength(2);
    expect(disposition).not.toMatch(/[/\\]/);
  });

  test("an attachment is returned byte for byte", async () => {
    const { id } = insertEmail();
    const response = await request(`/api/emails/${id}/attachments/0`);
    expect(Buffer.from(await response.arrayBuffer()).toString("base64")).toBe(
      PNG_BASE64,
    );
  });

  test("a missing attachment is 404", async () => {
    const { id } = insertEmail();
    for (const index of ["2", "-1", "x", "1.5"]) {
      const response = await request(`/api/emails/${id}/attachments/${index}`);
      expect(response.status).toBe(404);
    }
  });
});

describe("bulk operations", () => {
  test("archive and delete by id, then everything unarchived", async () => {
    const [a, b, c] = [insertEmail(), insertEmail(), insertEmail()];
    const archived = await send("PATCH", "/api/emails/bulk-archive", {
      ids: [a.id],
    });
    expect(await archived.json()).toEqual({ status: "ok", archived_count: 1 });

    const deleted = await send("DELETE", "/api/emails/bulk-delete", {
      ids: [b.id],
    });
    expect(await deleted.json()).toEqual({ status: "ok", deleted_count: 1 });
    expect(getAllEmails().map((e) => e.id)).toEqual([c.id]);

    await request("/api/emails", { method: "DELETE" });
    expect(getAllEmails(true).map((e) => e.id)).toEqual([a.id]);
  });
});
