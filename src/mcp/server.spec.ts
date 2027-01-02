import { describe, test, expect } from "bun:test";
import { getMtlsTestFixtures } from "@/webhook-server/mtls-test-fixtures";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import * as jose from "jose";
import { createMcpServer } from "./server";
import {
  createRequestEvent,
  getAllRequestEventsMeta,
  getRequestEvent,
} from "@/request-events/model";
import { TEST_PORT } from "@/test-config";
import { parseBase64 } from "@/util/base64";
import { createHandlerExecution } from "@/handler-executions/model";
import { createTcpConnection, getTcpConnection } from "@/tcp-connections/model";
import { getEmail } from "@/emails/model";
import { insertEmail, MULTIPART_EMAIL } from "@/emails/test-fixtures";
import { createHandler, getAllHandlers, getHandler } from "@/handlers/model";
import type { RequestEvent } from "@/request-events/schema";
import type { TcpConnection } from "@/tcp-connections/schema";
import type { Handler, NewHandler } from "@/handlers/schema";
import { randomUUID } from "@/util/uuid";
import { createFolder, readFile, statFile, writeFile } from "@/files/model";
import { now } from "@/util/datetime";

async function connectClient(): Promise<Client> {
  const client = new Client({ name: "test-client", version: "1.0.0" });
  const server = createMcpServer();
  const [clientTransport, serverTransport] =
    InMemoryTransport.createLinkedPair();
  await Promise.all([
    server.connect(serverTransport),
    client.connect(clientTransport),
  ]);
  return client;
}

async function callTool(
  client: Client,
  name: string,
  args: Record<string, unknown> = {},
): Promise<{ isError: boolean; text: string }> {
  const result = await client.callTool({ name, arguments: args });
  const content = result.content as { type: string; text: string }[];
  return { isError: result.isError === true, text: content[0]?.text ?? "" };
}

function makeRequestEvent(): RequestEvent {
  return {
    id: randomUUID(),
    type: "inbound",
    status: "complete",
    request_method: "POST",
    request_url: "/webhook",
    request_headers: [["Content-Type", "application/json"]],
    request_query_params: [],
    request_timestamp: now(),
  };
}

function makeTcpConnection(): TcpConnection {
  return {
    id: randomUUID(),
    client_ip: "127.0.0.1",
    client_port: 50000,
    server_ip: "127.0.0.1",
    server_port: 3002,
    status: "closed",
    open_timestamp: now(),
  };
}

function makeHandler(): NewHandler {
  return {
    id: randomUUID(),
    version_id: "1",
    name: "Test handler",
    code: "resp.status = 200;",
    path: "/webhook",
    method: "*",
    order: 0,
  };
}

describe("mcp/server", () => {
  test("tools/list exposes all 25 tools", async () => {
    const client = await connectClient();
    const { tools } = await client.listTools();
    const names = tools.map((t) => t.name).sort();
    expect(names).toEqual(
      [
        "send-http-request",
        "list-http-requests",
        "get-http-request",
        "archive-http-request",
        "list-tcp-connections",
        "get-tcp-connection",
        "archive-tcp-connection",
        "list-emails",
        "get-email",
        "archive-email",
        "list-handlers",
        "get-handler",
        "create-handler",
        "update-handler",
        "delete-handler",
        "list-files",
        "get-file",
        "write-file",
        "create-folder",
        "move-file",
        "delete-file",
        "inspect-jwt",
        "verify-jwt",
        "list-manual-pages",
        "get-manual-page",
      ].sort(),
    );
  });

  test("tools carry behavior annotations", async () => {
    const client = await connectClient();
    const { tools } = await client.listTools();
    const byName = Object.fromEntries(tools.map((t) => [t.name, t]));

    // Every tool declares annotations
    for (const tool of tools) {
      expect(tool.annotations, tool.name).toBeDefined();
      expect(tool.annotations!.readOnlyHint, tool.name).toBeBoolean();
      expect(tool.annotations!.openWorldHint, tool.name).toBeBoolean();
    }

    expect(byName["list-http-requests"].annotations).toMatchObject({
      readOnlyHint: true,
      openWorldHint: false,
    });
    expect(byName["delete-handler"].annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: true,
      idempotentHint: true,
    });
    expect(byName["archive-http-request"].annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
    });
    expect(byName["send-http-request"].annotations).toMatchObject({
      readOnlyHint: false,
      destructiveHint: false,
      openWorldHint: true,
    });
    expect(byName["verify-jwt"].annotations).toMatchObject({
      readOnlyHint: true,
      openWorldHint: true,
    });
  });

  describe("http request tools", () => {
    test("list-http-requests returns metadata without payloads", async () => {
      const event = createRequestEvent(makeRequestEvent());
      const client = await connectClient();

      const { isError, text } = await callTool(client, "list-http-requests");
      expect(isError).toBe(false);
      const list = JSON.parse(text);
      expect(list).toHaveLength(1);
      expect(list[0].id).toBe(event.id);
      expect(list[0].request_headers).toBeUndefined();
      expect(list[0].request_body).toBeUndefined();
    });

    test("list-http-requests excludes archived unless requested", async () => {
      createRequestEvent(makeRequestEvent());
      const archived = createRequestEvent(makeRequestEvent());
      const client = await connectClient();
      await callTool(client, "archive-http-request", { id: archived.id });

      const defaultList = JSON.parse(
        (await callTool(client, "list-http-requests")).text,
      );
      expect(defaultList).toHaveLength(1);

      const fullList = JSON.parse(
        (
          await callTool(client, "list-http-requests", {
            include_archived: true,
          })
        ).text,
      );
      expect(fullList).toHaveLength(2);
    });

    test("get-http-request returns full event with handler executions", async () => {
      const event = createRequestEvent(makeRequestEvent());
      const execution = createHandlerExecution({
        id: randomUUID(),
        handler_id: randomUUID(),
        request_event_id: event.id,
        order: 0,
        timestamp: now(),
        status: "success",
      });
      const client = await connectClient();

      const { isError, text } = await callTool(client, "get-http-request", {
        id: event.id,
      });
      expect(isError).toBe(false);
      const data = JSON.parse(text);
      expect(data.request.id).toBe(event.id);
      expect(data.request.request_headers).toEqual([
        ["Content-Type", "application/json"],
      ]);
      expect(data.handler_executions).toHaveLength(1);
      expect(data.handler_executions[0].id).toBe(execution.id);
    });

    test("get-http-request returns the encoded bodies", async () => {
      const event = createRequestEvent({
        ...makeRequestEvent(),
        response_body_encoded: parseBase64("H4sIAAAAAAAAAw=="),
      });
      const client = await connectClient();
      const { text } = await callTool(client, "get-http-request", {
        id: event.id,
      });
      const { request } = JSON.parse(text);
      expect(request.response_body_encoded).toBe("H4sIAAAAAAAAAw==");
      expect(request.request_body_encoded).toBeNull();
    });

    test("request results link forwarded requests to the original", async () => {
      const parent = createRequestEvent(makeRequestEvent());
      const child = createRequestEvent({
        ...makeRequestEvent(),
        type: "outbound",
        parent_request_id: parent.id,
      });
      const client = await connectClient();

      const full = await callTool(client, "get-http-request", { id: child.id });
      expect(JSON.parse(full.text).request.parent_request_id).toBe(parent.id);

      const list = await callTool(client, "list-http-requests");
      const listed = JSON.parse(list.text).find(
        (e: { id: string }) => e.id === child.id,
      );
      expect(listed.parent_request_id).toBe(parent.id);
    });

    test("get-http-request returns error for unknown id", async () => {
      const client = await connectClient();
      const { isError } = await callTool(client, "get-http-request", {
        id: randomUUID(),
      });
      expect(isError).toBe(true);
    });

    test("get-http-request rejects invalid uuid input", async () => {
      const client = await connectClient();
      const { isError, text } = await callTool(client, "get-http-request", {
        id: "not-a-uuid",
      });
      expect(isError).toBe(true);
      expect(text).toContain("Input validation error");
    });

    test("archive-http-request sets the archived timestamp", async () => {
      const event = createRequestEvent(makeRequestEvent());
      const client = await connectClient();

      const { isError, text } = await callTool(client, "archive-http-request", {
        id: event.id,
      });
      expect(isError).toBe(false);
      expect(JSON.parse(text).archived_timestamp).toBeNumber();
      expect(getRequestEvent(event.id).archived_timestamp).toBeNumber();
    });

    test("send-http-request sends a request that gets captured", async () => {
      const client = await connectClient();

      const { isError, text } = await callTool(client, "send-http-request", {
        method: "POST",
        external: true,
        // Absolute URL targeting the webhook server started by test-setup
        url: `http://localhost:${TEST_PORT}/mcp-send-test`,
        headers: [["Content-Type", "application/json"]],
        query: [["source", "mcp"]],
        body: parseBase64(
          Buffer.from(JSON.stringify({ hello: "mcp" })).toString("base64"),
        ),
      });
      expect(isError).toBe(false);
      const response = JSON.parse(text);
      expect(response.status).toBe(200);

      const captured = getAllRequestEventsMeta().find(
        (event) =>
          event.type === "outbound" &&
          event.request_url.includes("/mcp-send-test"),
      );
      expect(captured).toBeDefined();
      expect(captured!.request_method).toBe("POST");
    });

    test("send-http-request surfaces connection errors as tool errors", async () => {
      const client = await connectClient();

      const { isError } = await callTool(client, "send-http-request", {
        method: "GET",
        external: true,
        // Discard port: nothing listens here
        url: "http://localhost:9/unreachable",
      });
      expect(isError).toBe(true);
    });

    test("send-http-request rejects an absolute URL when external is omitted", async () => {
      const client = await connectClient();

      const { isError } = await callTool(client, "send-http-request", {
        method: "GET",
        // external defaults to false (internal), which requires a path
        url: "https://example.com/whatever",
      });
      expect(isError).toBe(true);
    });
  });

  describe("tcp connection tools", () => {
    test("list-tcp-connections returns metadata without data fields", async () => {
      const connection = createTcpConnection(makeTcpConnection());
      const client = await connectClient();

      const { isError, text } = await callTool(client, "list-tcp-connections");
      expect(isError).toBe(false);
      const list = JSON.parse(text);
      expect(list).toHaveLength(1);
      expect(list[0].id).toBe(connection.id);
      expect(list[0].received_data).toBeUndefined();
    });

    test("get-tcp-connection returns the full connection", async () => {
      const connection = createTcpConnection(makeTcpConnection());
      const client = await connectClient();

      const { isError, text } = await callTool(client, "get-tcp-connection", {
        id: connection.id,
      });
      expect(isError).toBe(false);
      expect(JSON.parse(text).client_ip).toBe("127.0.0.1");
    });

    test("get-tcp-connection returns error for unknown id", async () => {
      const client = await connectClient();
      const { isError, text } = await callTool(client, "get-tcp-connection", {
        id: randomUUID(),
      });
      expect(isError).toBe(true);
      expect(text).toContain("not found");
    });

    test("archive-tcp-connection archives the connection", async () => {
      const connection = createTcpConnection(makeTcpConnection());
      const client = await connectClient();

      const { isError } = await callTool(client, "archive-tcp-connection", {
        id: connection.id,
      });
      expect(isError).toBe(false);
      expect(getTcpConnection(connection.id)?.archived_timestamp).toBeNumber();
    });
  });

  describe("email tools", () => {
    test("list-emails returns metadata without content", async () => {
      const email = insertEmail();
      const client = await connectClient();

      const { isError, text } = await callTool(client, "list-emails");
      expect(isError).toBe(false);
      expect(JSON.parse(text)).toEqual([email]);
    });

    test("get-email returns content, and the source only on request", async () => {
      const { id } = insertEmail();
      const client = await connectClient();

      const data = JSON.parse(
        (await callTool(client, "get-email", { id })).text,
      );
      expect(data.text).toContain("Plain body");
      // Inline images are left as references instead of megabytes of base64
      expect(data.html).toContain("cid:logo");
      expect(data.headers[0]).toEqual(["Received", "from a.example.com"]);
      expect(data.attachments).toHaveLength(2);
      expect(data).not.toHaveProperty("raw");

      const withRaw = JSON.parse(
        (await callTool(client, "get-email", { id, include_raw: true })).text,
      );
      expect(Buffer.from(withRaw.raw, "base64")).toEqual(MULTIPART_EMAIL);
    });

    test("archive-email archives the email", async () => {
      const { id } = insertEmail();
      const client = await connectClient();

      const { isError } = await callTool(client, "archive-email", { id });
      expect(isError).toBe(false);
      expect(getEmail(id)?.archived_timestamp).toBeNumber();
    });

    test("get-email and archive-email return errors for unknown ids", async () => {
      const client = await connectClient();
      for (const tool of ["get-email", "archive-email"]) {
        const { isError, text } = await callTool(client, tool, {
          id: randomUUID(),
        });
        expect(isError).toBe(true);
        expect(text).toContain("not found");
      }
    });
  });

  describe("file tools", () => {
    test("list-files lists a folder, recursively on request", async () => {
      writeFile("/a/b.txt", new TextEncoder().encode("b"));
      writeFile("/c.txt", new TextEncoder().encode("c"));
      const client = await connectClient();
      const root = JSON.parse((await callTool(client, "list-files")).text);
      expect(root.map((e: { path: string }) => e.path)).toEqual([
        "/a",
        "/c.txt",
      ]);
      const all = JSON.parse(
        (await callTool(client, "list-files", { path: "/", recursive: true }))
          .text,
      );
      expect(all).toHaveLength(3);
      const missing = await callTool(client, "list-files", { path: "/nope" });
      expect(missing.isError).toBe(true);
    });

    test("get-file returns text for text files and base64 otherwise", async () => {
      writeFile("/t.json", new TextEncoder().encode('{"a":1}'));
      writeFile("/b.bin", new Uint8Array([0, 0xff]));
      // Declared as text but not valid UTF-8
      writeFile("/bad.txt", new Uint8Array([0xff, 0xfe]));
      const client = await connectClient();

      const text = JSON.parse(
        (await callTool(client, "get-file", { path: "/t.json" })).text,
      );
      expect(text).toMatchObject({ path: "/t.json", text: '{"a":1}' });
      expect(text).not.toHaveProperty("base64");

      const binary = JSON.parse(
        (await callTool(client, "get-file", { path: "/b.bin" })).text,
      );
      expect(binary.base64).toBe("AP8=");
      expect(binary).not.toHaveProperty("text");

      const invalid = JSON.parse(
        (await callTool(client, "get-file", { path: "/bad.txt" })).text,
      );
      expect(invalid.base64).toBe("//4=");
    });

    test("get-file reports folders, missing files and invalid paths as errors", async () => {
      createFolder("/dir");
      const client = await connectClient();
      expect(await callTool(client, "get-file", { path: "/dir" })).toEqual({
        isError: true,
        text: "/dir is a folder",
      });
      expect(
        (await callTool(client, "get-file", { path: "/none" })).isError,
      ).toBe(true);
      const invalid = await callTool(client, "get-file", { path: "/a/../b" });
      expect(invalid.isError).toBe(true);
      expect(invalid.text).toContain('".." segment');
    });

    test("write-file writes text or base64, but not both", async () => {
      const client = await connectClient();
      const written = JSON.parse(
        (
          await callTool(client, "write-file", {
            path: "/site/index.html",
            text: "<h1>hi</h1>",
          })
        ).text,
      );
      expect(written.content_type).toStartWith("text/html");
      expect(readFile("/site/index.html")?.content.toString()).toBe(
        "<h1>hi</h1>",
      );

      await callTool(client, "write-file", {
        path: "/img",
        base64: "iVBORw==",
        content_type: "image/png",
      });
      expect(statFile("/img")?.content_type).toBe("image/png");
      expect([...readFile("/img")!.content]).toEqual([0x89, 0x50, 0x4e, 0x47]);

      const both = await callTool(client, "write-file", {
        path: "/x",
        text: "a",
        base64: "YQ==",
      });
      expect(both.isError).toBe(true);
      const neither = await callTool(client, "write-file", { path: "/x" });
      expect(neither.isError).toBe(true);
    });

    test("create-folder, move-file and delete-file", async () => {
      const client = await connectClient();
      await callTool(client, "create-folder", { path: "/f/g" });
      expect(statFile("/f/g")?.kind).toBe("folder");

      writeFile("/f/g/x.txt", new TextEncoder().encode("x"));
      const moved = await callTool(client, "move-file", {
        from: "/f",
        to: "/h",
      });
      expect(JSON.parse(moved.text).path).toBe("/h");
      expect(readFile("/h/g/x.txt")?.content.toString()).toBe("x");

      writeFile("/other", new Uint8Array());
      const conflict = await callTool(client, "move-file", {
        from: "/other",
        to: "/h",
      });
      expect(conflict).toEqual({ isError: true, text: "/h already exists" });

      const deleted = await callTool(client, "delete-file", { path: "/h" });
      expect(JSON.parse(deleted.text)).toEqual({
        status: "ok",
        deleted_count: 3,
      });
      expect(
        (await callTool(client, "delete-file", { path: "/h" })).isError,
      ).toBe(true);
    });
  });

  describe("handler tools", () => {
    test("create-handler makes a module-only handler with a module name", async () => {
      const client = await connectClient();
      const { isError, text } = await callTool(client, "create-handler", {
        name: "Auth helpers",
        code: "export const x = 1;",
      });
      expect(isError).toBe(false);
      const created = JSON.parse(text);
      expect(created.module_name).toBe("auth-helpers");
      expect(created.method).toBeNull();
      expect(created.path).toBeNull();
    });

    test("create-handler takes a module name and refuses a taken one", async () => {
      const client = await connectClient();
      const first = await callTool(client, "create-handler", {
        name: "One",
        code: "resp.status = 200;",
        module_name: "shared-code",
        method: "GET",
        path: "/one",
      });
      expect(JSON.parse(first.text).module_name).toBe("shared-code");

      const second = await callTool(client, "create-handler", {
        name: "Two",
        code: "resp.status = 200;",
        module_name: "shared-code",
      });
      expect(second.isError).toBe(true);
      expect(second.text).toContain(
        "Module name 'shared-code' is already used by handler 'One'",
      );
    });

    test("create-handler needs both method and path, or neither", async () => {
      const client = await connectClient();
      const { isError, text } = await callTool(client, "create-handler", {
        name: "Half",
        code: "resp.status = 200;",
        path: "/half",
      });
      expect(isError).toBe(true);
      expect(text).toContain("Set both method and path, or neither");
    });

    test("update-handler can remove a handler's route", async () => {
      const handler = createHandler(makeHandler());
      const client = await connectClient();
      const { isError, text } = await callTool(client, "update-handler", {
        id: handler.id,
        method: null,
        path: null,
        module_name: "renamed",
      });
      expect(isError).toBe(false);
      expect(JSON.parse(text)).toMatchObject({
        method: null,
        path: null,
        module_name: "renamed",
      });
    });

    test("list-handlers returns metadata without code", async () => {
      const handler = createHandler(makeHandler());
      const client = await connectClient();

      const { isError, text } = await callTool(client, "list-handlers");
      expect(isError).toBe(false);
      const list = JSON.parse(text);
      expect(list).toHaveLength(1);
      expect(list[0].id).toBe(handler.id);
      expect(list[0].code).toBeUndefined();
    });

    test("get-handler returns the handler with code", async () => {
      const handler = createHandler(makeHandler());
      const client = await connectClient();

      const { isError, text } = await callTool(client, "get-handler", {
        id: handler.id,
      });
      expect(isError).toBe(false);
      expect(JSON.parse(text).code).toBe("resp.status = 200;");
    });

    test("create-handler assigns id and next order automatically", async () => {
      createHandler({ ...makeHandler(), order: 5 });
      const client = await connectClient();

      const { isError, text } = await callTool(client, "create-handler", {
        name: "Created via MCP",
        code: "resp.body = 'hi';",
        path: "/mcp-created",
        method: "POST",
      });
      expect(isError).toBe(false);
      const created = JSON.parse(text);
      expect(created.order).toBe(6);
      expect(getHandler(created.id).name).toBe("Created via MCP");
    });

    test("update-handler only changes provided fields", async () => {
      const handler = createHandler(makeHandler());
      const client = await connectClient();

      const { isError, text } = await callTool(client, "update-handler", {
        id: handler.id,
        name: "Renamed",
      });
      expect(isError).toBe(false);
      const updated = JSON.parse(text);
      expect(updated.name).toBe("Renamed");
      expect(updated.code).toBe(handler.code);
      expect(updated.path).toBe(handler.path);
    });

    test("create-handler and update-handler set and validate mtls_ca", async () => {
      const f = await getMtlsTestFixtures();
      const client = await connectClient();

      const created = await callTool(client, "create-handler", {
        name: "mTLS via MCP",
        code: "clientCert.requireClientCertVerification();",
        path: "/mcp-mtls",
        method: "GET",
        mtls_ca: f.ca.cert,
      });
      expect(created.isError).toBe(false);
      const id = JSON.parse(created.text).id;
      expect(getHandler(id).mtls_ca).toBe(f.ca.cert);

      const rejected = await callTool(client, "update-handler", {
        id,
        mtls_ca: "not a certificate",
      });
      expect(rejected.isError).toBe(true);
      expect(rejected.text).toContain("Invalid client certificate CA");
      expect(getHandler(id).mtls_ca).toBe(f.ca.cert);

      const cleared = await callTool(client, "update-handler", {
        id,
        mtls_ca: null,
      });
      expect(cleared.isError).toBe(false);
      expect(getHandler(id).mtls_ca ?? null).toBeNull();
    });

    test("update-handler returns error for unknown id", async () => {
      const client = await connectClient();
      const { isError } = await callTool(client, "update-handler", {
        id: randomUUID(),
        name: "Renamed",
      });
      expect(isError).toBe(true);
    });

    test("delete-handler removes the handler", async () => {
      const handler = createHandler(makeHandler());
      const client = await connectClient();

      const { isError } = await callTool(client, "delete-handler", {
        id: handler.id,
      });
      expect(isError).toBe(false);
      expect(getAllHandlers()).toHaveLength(0);
    });
  });

  describe("jwt tools", () => {
    const secret = "test-secret-value";

    async function makeToken(
      key: jose.CryptoKey | Uint8Array,
      alg: string,
      claims: Record<string, unknown> = {},
    ): Promise<string> {
      return new jose.SignJWT({ sub: "user-1", ...claims })
        .setProtectedHeader({ alg })
        .setIssuedAt()
        .setExpirationTime("5m")
        .sign(key);
    }

    test("inspect-jwt decodes header and payload", async () => {
      const token = await makeToken(new TextEncoder().encode(secret), "HS256");
      const client = await connectClient();

      const { isError, text } = await callTool(client, "inspect-jwt", {
        token,
      });
      expect(isError).toBe(false);
      const data = JSON.parse(text);
      expect(data.isValid).toBe(true);
      expect(data.headers.alg).toBe("HS256");
      expect(data.payload.sub).toBe("user-1");
    });

    test("inspect-jwt accepts a Bearer prefix", async () => {
      const token = await makeToken(new TextEncoder().encode(secret), "HS256");
      const client = await connectClient();

      const { isError, text } = await callTool(client, "inspect-jwt", {
        token: `Bearer ${token}`,
      });
      expect(isError).toBe(false);
      expect(JSON.parse(text).payload.sub).toBe("user-1");
    });

    test("inspect-jwt returns error for a non-JWT", async () => {
      const client = await connectClient();
      const { isError } = await callTool(client, "inspect-jwt", {
        token: "not a jwt",
      });
      expect(isError).toBe(true);
    });

    test("verify-jwt validates an HMAC-signed token", async () => {
      const token = await makeToken(new TextEncoder().encode(secret), "HS256");
      const client = await connectClient();

      const { text } = await callTool(client, "verify-jwt", {
        token,
        key: secret,
      });
      expect(JSON.parse(text).isValid).toBe(true);
    });

    test("verify-jwt rejects a wrong HMAC secret", async () => {
      const token = await makeToken(new TextEncoder().encode(secret), "HS256");
      const client = await connectClient();

      const { text } = await callTool(client, "verify-jwt", {
        token,
        key: "wrong-secret",
      });
      const result = JSON.parse(text);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain("signature");
    });

    test("verify-jwt rejects an expired token", async () => {
      const token = await new jose.SignJWT({ sub: "user-1" })
        .setProtectedHeader({ alg: "HS256" })
        .setIssuedAt(Math.floor(Date.now() / 1000) - 600)
        .setExpirationTime(Math.floor(Date.now() / 1000) - 300)
        .sign(new TextEncoder().encode(secret));
      const client = await connectClient();

      const { text } = await callTool(client, "verify-jwt", {
        token,
        key: secret,
      });
      const result = JSON.parse(text);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain("expired");
    });

    test("verify-jwt validates with a public key PEM", async () => {
      const { publicKey, privateKey } = await jose.generateKeyPair("RS256", {
        extractable: true,
      });
      const token = await makeToken(privateKey, "RS256");
      const client = await connectClient();

      const { text } = await callTool(client, "verify-jwt", {
        token,
        key: await jose.exportSPKI(publicKey),
      });
      expect(JSON.parse(text).isValid).toBe(true);
    });

    test("verify-jwt derives the public key from a private key PEM", async () => {
      const { privateKey } = await jose.generateKeyPair("ES256", {
        extractable: true,
      });
      const token = await makeToken(privateKey, "ES256");
      const client = await connectClient();

      const { text } = await callTool(client, "verify-jwt", {
        token,
        key: await jose.exportPKCS8(privateKey),
      });
      expect(JSON.parse(text).isValid).toBe(true);
    });

    test("verify-jwt validates against a JWKS document", async () => {
      const { publicKey, privateKey } = await jose.generateKeyPair("RS256", {
        extractable: true,
      });
      const token = await makeToken(privateKey, "RS256");
      const jwk = await jose.exportJWK(publicKey);
      jwk.alg = "RS256";
      const client = await connectClient();

      const { text } = await callTool(client, "verify-jwt", {
        token,
        key: JSON.stringify({ keys: [jwk] }),
      });
      expect(JSON.parse(text).isValid).toBe(true);
    });

    test("verify-jwt reports when no key is provided", async () => {
      const token = await makeToken(new TextEncoder().encode(secret), "HS256");
      const client = await connectClient();

      const { text } = await callTool(client, "verify-jwt", { token });
      const result = JSON.parse(text);
      expect(result.isValid).toBe(false);
      expect(result.error).toContain("No key");
    });
  });

  describe("manual tools", () => {
    test("list-manual-pages returns the page names", async () => {
      const client = await connectClient();
      const { isError, text } = await callTool(client, "list-manual-pages");
      expect(isError).toBe(false);
      const pages = JSON.parse(text);
      expect(pages).toContain("home");
      expect(pages).toContain("handlers");
    });

    test("get-manual-page returns raw markdown", async () => {
      const client = await connectClient();
      const { isError, text } = await callTool(client, "get-manual-page", {
        name: "home",
      });
      expect(isError).toBe(false);
      expect(text.length).toBeGreaterThan(0);
    });

    test("get-manual-page returns error for unknown page", async () => {
      const client = await connectClient();
      const { isError, text } = await callTool(client, "get-manual-page", {
        name: "does-not-exist",
      });
      expect(isError).toBe(true);
      expect(text).toContain("Available pages");
    });
  });
});
