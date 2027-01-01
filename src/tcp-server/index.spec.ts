import { describe, test, expect, afterEach, beforeEach } from "bun:test";
import { connect, type Socket } from "net";
import { startTcpServer } from "./index";
import {
  deleteTcpConnection,
  getAllTcpConnections,
} from "@/tcp-connections/model";
import { getAllTcpHandlerExecutions } from "@/tcp-handler-executions/model";
import { createTcpHandler, updateTcpHandler } from "@/tcp-handlers/model";
import { createHandler } from "@/handlers/model";
import {
  getSharedState,
  updateSharedState,
} from "@/handler-runtime/shared-state/model";
import { TEST_PORT as WEBHOOK_PORT } from "@/test-config";
import { randomUUID } from "@/util/uuid";
import { sleep } from "bun";
import { db } from "@/db";
import { parseBase64 } from "@/util/base64";
import { readFile, writeFile } from "@/files/model";

let server: ReturnType<typeof startTcpServer>;
const TEST_PORT = 13337;

beforeEach(() => {
  server = startTcpServer(TEST_PORT);
});

afterEach(() => {
  if (server) {
    server.stop(true);
  }
});

test("TCP server accepts connections and stores them in database", async () => {
  // Create a TCP client connection
  const socket = await Bun.connect({
    hostname: "localhost",
    port: TEST_PORT,
    socket: {
      open() {},
      data() {},
      close() {},
      error() {},
    },
  });

  const connections = getAllTcpConnections();
  expect(connections.length).toBe(1);
  expect(connections[0].client_port).toBeGreaterThan(0);
  expect(connections[0].server_port).toBe(TEST_PORT);
  expect(connections[0].status).toBe("active");

  socket.end();
});

test("TCP server records received data and sends ack", async () => {
  let receivedData = "";

  const socket = await Bun.connect({
    hostname: "localhost",
    port: TEST_PORT,
    socket: {
      open() {},
      data(_socket, data) {
        receivedData += data.toString();
      },
      close() {},
      error() {},
    },
  });

  // Send test data
  socket.write("Hello TCP Server");

  // Wait for response and data processing
  await sleep(10);

  expect(receivedData).toBe("ack\n");

  const connections = getAllTcpConnections();
  expect(connections.length).toBe(1);
  expect(connections[0].received_data).toBe(
    parseBase64(Buffer.from("Hello TCP Server").toString("base64")),
  );
  expect(connections[0].sent_data).toBe(
    parseBase64(Buffer.from("ack\n").toString("base64")),
  );

  socket.end();
});

test("TCP server updates connection status on close", async () => {
  const socket = await Bun.connect({
    hostname: "localhost",
    port: TEST_PORT,
    socket: {
      open() {},
      data() {},
      close() {},
      error() {},
    },
  });

  // Verify connection is created
  await sleep(10);
  let connections = getAllTcpConnections();
  expect(connections.length).toBe(1);
  expect(connections[0].status).toBe("active");
  expect(connections[0].closed_timestamp).toBeNull();

  // Close connection
  socket.end();

  // Wait for close to be processed
  await sleep(10);

  connections = getAllTcpConnections();
  expect(connections.length).toBe(1);
  expect(connections[0].status).toBe("closed");
  expect(connections[0].closed_timestamp).not.toBeNull();
});

test("TCP server handles multiple connections", async () => {
  // Create multiple connections
  const socket1 = await Bun.connect({
    hostname: "localhost",
    port: TEST_PORT,
    socket: {
      open() {},
      data() {},
      close() {},
      error() {},
    },
  });

  const socket2 = await Bun.connect({
    hostname: "localhost",
    port: TEST_PORT,
    socket: {
      open() {},
      data() {},
      close() {},
      error() {},
    },
  });

  // Give connections time to be recorded
  await sleep(10);

  const connections = getAllTcpConnections();
  expect(connections.length).toBe(2);
  expect(connections[0].status).toBe("active");
  expect(connections[1].status).toBe("active");

  socket1.end();
  socket2.end();
});

test("TCP server accumulates data from multiple sends", async () => {
  let receivedData = "";

  const socket = await Bun.connect({
    hostname: "localhost",
    port: TEST_PORT,
    socket: {
      open() {},
      data(_socket, data) {
        receivedData += data.toString();
      },
      close() {},
      error() {},
    },
  });

  // Give connection time to be established
  await sleep(10);

  // Send multiple pieces of data
  socket.write("First ");
  await sleep(50);
  socket.write("Second ");
  await sleep(50);
  socket.write("Third");

  // Wait for all data to be processed
  await sleep(10);

  // Should receive 3 ack messages
  expect(receivedData).toBe("ack\nack\nack\n");

  const connections = getAllTcpConnections();
  expect(connections.length).toBe(1);

  const expectedData = parseBase64(
    Buffer.from("First Second Third").toString("base64"),
  );
  const expectedSent = parseBase64(
    Buffer.from("ack\nack\nack\n").toString("base64"),
  );

  expect(connections[0].received_data).toBe(expectedData);
  expect(connections[0].sent_data).toBe(expectedSent);

  socket.end();
});

describe("TCP handlers", () => {
  const clients: Socket[] = [];

  afterEach(async () => {
    for (const client of clients.splice(0)) client.destroy();
    // Handlers that are still running would write into the next test
    await waitFor(() =>
      getAllTcpHandlerExecutions().every((e) => e.status !== "running"),
    );
  });

  async function waitFor(condition: () => boolean) {
    const deadline = Date.now() + 3000;
    while (!condition()) {
      if (Date.now() > deadline) throw new Error("Timed out waiting");
      await sleep(5);
    }
  }

  function defineHandler(code: string) {
    return createTcpHandler({
      id: randomUUID(),
      version_id: "1",
      name: "Test handler",
      code,
      enabled: true,
    });
  }

  /** Connects a client that collects everything it receives. */
  async function openClient() {
    const client = connect({
      port: TEST_PORT,
      host: "127.0.0.1",
      allowHalfOpen: true,
    });
    clients.push(client);
    const chunks: Buffer[] = [];
    const state = { ended: false };
    client.on("data", (chunk) => chunks.push(chunk));
    client.on("end", () => (state.ended = true));
    client.on("error", () => {});
    await new Promise<void>((resolve) => client.once("connect", resolve));
    const received = () => Buffer.concat(chunks).toString();
    return {
      socket: client,
      received,
      hasEnded: () => state.ended,
      waitForData: (expected: string) =>
        waitFor(() => received().includes(expected)),
    };
  }

  /** Executions in the order they ran, once `count` of them have finished. */
  async function finishedExecutions(count: number) {
    const executions = () =>
      getAllTcpHandlerExecutions().sort((a, b) => a.order - b.order);
    await waitFor(
      () => executions().filter((e) => e.status !== "running").length === count,
    );
    return executions();
  }

  const sentData = () =>
    Buffer.from(getAllTcpConnections()[0].sent_data ?? "", "base64").toString();

  test("reads and writes the shared files", async () => {
    writeFile("/tcp/greeting.txt", new TextEncoder().encode("hello"));
    defineHandler(`
      files.writeText("/tcp/last.txt", data);
      send(files.readText("/tcp/greeting.txt") + " " + typeof files.serve + "\\n");
    `);
    const client = await openClient();
    client.socket.write("ping");
    await client.waitForData("\n");
    expect(client.received()).toBe("hello undefined\n");
    await finishedExecutions(1);
    expect(readFile("/tcp/last.txt")?.content.toString()).toBe("ping");
  });

  test("records a handler that throws and keeps the server running", async () => {
    defineHandler(`
      console.log("before");
      if (data === "bad") throw new Error("boom");
      send("ok\\n");
    `);
    const client = await openClient();
    client.socket.write("bad");
    await client.waitForData("error\n");

    const [execution] = await finishedExecutions(1);
    expect(execution.status).toBe("error");
    expect(execution.error_message).toBe("boom");
    expect(execution.console_output).toBe("[LOG] before");
    expect(sentData()).toBe("error\n");

    client.socket.write("good");
    await client.waitForData("ok\n");
    expect((await finishedExecutions(2))[1].status).toBe("success");
  });

  test("records a handler that throws after an await", async () => {
    defineHandler(`
      send("first\\n");
      shared.kept = true;
      await sleep(20);
      console.log("later");
      throw new Error("late");
    `);
    const client = await openClient();
    client.socket.write("hi");
    await client.waitForData("error\n");

    const [execution] = await finishedExecutions(1);
    expect(execution.status).toBe("error");
    expect(execution.error_message).toBe("late");
    expect(execution.console_output).toBe("[LOG] later");
    expect(client.received()).toBe("first\nerror\n");
    expect(sentData()).toBe("first\nerror\n");
    expect(getSharedState().data).toEqual({ kept: true });
  });

  test("records what a handler does after an await", async () => {
    defineHandler(`
      console.log("a");
      send("first\\n");
      await sleep(20);
      console.log("b");
      shared.x = 1;
      send("second\\n");
    `);
    const client = await openClient();
    client.socket.write("hi");
    await client.waitForData("first\n");
    expect(getAllTcpHandlerExecutions()[0].status).toBe("running");

    const [execution] = await finishedExecutions(1);
    await client.waitForData("second\n");
    expect(execution.status).toBe("success");
    expect(execution.console_output).toBe("[LOG] a\n[LOG] b");
    expect(client.received()).toBe("first\nsecond\n");
    expect(sentData()).toBe("first\nsecond\n");
    expect(getSharedState().data).toEqual({ x: 1 });
  });

  test("records a failure to load shared state", async () => {
    updateSharedState({ kept: true });
    defineHandler(`send("ok\\n");`);
    const client = await openClient();

    db.run("ALTER TABLE shared_state RENAME TO shared_state_hidden");
    try {
      client.socket.write("first");
      await client.waitForData("error\n");
      const [execution] = await finishedExecutions(1);
      expect(execution.status).toBe("error");
      expect(execution.error_message).toContain("shared_state");
    } finally {
      db.run("ALTER TABLE shared_state_hidden RENAME TO shared_state");
    }

    client.socket.write("second");
    await client.waitForData("ok\n");
    expect((await finishedExecutions(2))[1].status).toBe("success");
    expect(getSharedState().data).toEqual({ kept: true });
  });

  test("records a syntax error", async () => {
    defineHandler("const = 1");
    const client = await openClient();
    client.socket.write("hi");
    await client.waitForData("error\n");
    const [execution] = await finishedExecutions(1);
    expect(execution.status).toBe("error");
    expect(execution.error_message).toBeTruthy();
  });

  test("runs one handler at a time per connection, in order", async () => {
    defineHandler(`
      send("start " + data + "\\n");
      await sleep(data === "a" ? 60 : 1);
      send("end " + data + "\\n");
    `);
    const client = await openClient();
    client.socket.write("a");
    await client.waitForData("start a");
    client.socket.write("b");
    await sleep(20);
    // Received data is recorded right away, even though "b" has to wait
    expect(getAllTcpConnections()[0].received_data).toBe(
      parseBase64(btoa("ab")),
    );

    const executions = await finishedExecutions(2);
    await client.waitForData("end b\n");
    expect(client.received()).toBe("start a\nend a\nstart b\nend b\n");
    expect(executions.map((e) => e.order)).toEqual([0, 1]);
  });

  test("runs handlers for different connections in parallel", async () => {
    defineHandler(`
      if (data === "slow") await sleep(100);
      send(data + " done\\n");
    `);
    const slow = await openClient();
    const fast = await openClient();
    slow.socket.write("slow");
    await waitFor(() => getAllTcpHandlerExecutions().length === 1);
    fast.socket.write("fast");
    await fast.waitForData("fast done");
    expect(slow.received()).toBe("");
    await slow.waitForData("slow done");
  });

  test("uses the handler that was active when the data arrived", async () => {
    const handler = defineHandler(`await sleep(80); send("old " + data + ";")`);
    const client = await openClient();
    client.socket.write("1");
    await waitFor(() => getAllTcpHandlerExecutions().length === 1);
    client.socket.write("2");
    await sleep(15);
    updateTcpHandler({ id: handler.id, code: `send("new " + data + ";")` });
    client.socket.write("3");
    await sleep(15);
    updateTcpHandler({ id: handler.id, enabled: false });
    client.socket.write("4");

    await client.waitForData("ack\n");
    expect(client.received()).toBe("old 1;old 2;new 3;ack\n");
  });

  test("replies after the client finishes sending, then closes", async () => {
    defineHandler(`await sleep(50); send("delayed\\n");`);
    const client = await openClient();
    client.socket.end("hi");
    await sleep(20);
    expect(getAllTcpConnections()[0].status).toBe("active");

    await waitFor(client.hasEnded);
    expect(client.received()).toBe("delayed\n");
    await waitFor(() => getAllTcpConnections()[0].status === "closed");
    expect(sentData()).toBe("delayed\n");
  });

  test("delivers a large reply completely before closing", async () => {
    const size = 20_000_000;
    defineHandler(`send("x".repeat(${size}));`);
    const client = await openClient();
    client.socket.end("hi");
    await waitFor(client.hasEnded);
    expect(client.received().length).toBe(size);
    await waitFor(() => getAllTcpConnections()[0].status === "closed");
    expect(sentData().length).toBe(size);
  });

  test("finishes running and waiting handlers after the client disconnects", async () => {
    defineHandler(`
      send("sent;");
      await sleep(60);
      send("unsent;");
      shared.done = [...(shared.done ?? []), data];
    `);
    const client = await openClient();
    client.socket.write("1");
    await client.waitForData("sent;");
    client.socket.write("2");
    await sleep(15);
    client.socket.resetAndDestroy();
    await waitFor(() => getAllTcpConnections()[0].status === "closed");

    const executions = await finishedExecutions(2);
    const warning =
      "[WARN] send() did nothing because the connection is closed";
    expect(executions.map((e) => e.status)).toEqual(["success", "success"]);
    expect(executions[0].console_output).toBe(warning);
    expect(executions[1].console_output).toBe(`${warning}\n${warning}`);
    expect(sentData()).toBe("sent;");
    expect(getSharedState().data).toEqual({ done: ["1", "2"] });
  });

  test("tolerates the connection being deleted while a handler runs", async () => {
    defineHandler(`await sleep(30); send(data + ";");`);
    const client = await openClient();
    client.socket.write("1");
    await waitFor(() => getAllTcpHandlerExecutions().length === 1);
    deleteTcpConnection(getAllTcpConnections()[0].id);

    await client.waitForData("1;");
    client.socket.write("2");
    await client.waitForData("2;");
    expect(getAllTcpConnections()).toEqual([]);
    expect(getAllTcpHandlerExecutions()).toEqual([]);

    client.socket.end();
    await waitFor(client.hasEnded);
  });

  test("overlapping connections keep each other's shared changes", async () => {
    updateSharedState({ count: 0 });
    defineHandler(`
      shared.count++;
      await sleep(30);
      shared.count++;
      send("done");
    `);
    const all = await Promise.all([openClient(), openClient(), openClient()]);
    for (const client of all) client.socket.write("hi");
    await finishedExecutions(3);
    expect(getSharedState().data).toEqual({ count: 6 });
  });

  test("warns about shared values that can't be saved", async () => {
    defineHandler(`shared.big = 1n; shared.ok = true;`);
    const client = await openClient();
    client.socket.write("hi");
    const [execution] = await finishedExecutions(1);
    expect(execution.status).toBe("success");
    expect(execution.console_output).toBe(
      "[WARN] Can't be stored as JSON, so not saved: shared.big",
    );
    expect(getSharedState().data).toEqual({ ok: true });
  });

  test("a running TCP handler sees changes made by an HTTP handler", async () => {
    defineHandler(`
      while (!shared.fromHttp) await sleep(5);
      send(shared.fromHttp);
    `);
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "HTTP handler",
      method: "GET",
      path: "/set-shared",
      code: `shared.fromHttp = "hello from HTTP";`,
      order: 1,
    });
    const client = await openClient();
    client.socket.write("hi");
    await waitFor(() => getAllTcpHandlerExecutions().length === 1);
    await fetch(`http://localhost:${WEBHOOK_PORT}/set-shared`);
    await client.waitForData("hello from HTTP");
  });

  test("TCP and HTTP handlers can use _ on shared after an await", async () => {
    defineHandler(`
      shared.seen = _.union(shared.seen ?? [], ["tcp started"]);
      while (!shared.seen.includes("http")) await _.delay(5);
      shared.seen = _.union(shared.seen, ["tcp"]);
      send(shared.seen.join());
    `);
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "HTTP handler",
      method: "GET",
      path: "/add-shared",
      code: `await _.delay(5); shared.seen = _.union(shared.seen, ["http"]);`,
      order: 1,
    });
    const client = await openClient();
    client.socket.write("hi");
    await waitFor(() => getAllTcpHandlerExecutions().length === 1);
    await fetch(`http://localhost:${WEBHOOK_PORT}/add-shared`);
    await client.waitForData("tcp started,http,tcp");
    await finishedExecutions(1);
    expect(getSharedState().data).toEqual({
      seen: ["tcp started", "http", "tcp"],
    });
  });
});

test("TCP handlers can use es-toolkit as _", async () => {
  createTcpHandler({
    id: randomUUID(),
    version_id: "1",
    name: "Test handler",
    code: "send(_.words(data).map(_.capitalize).join(' '));",
    enabled: true,
  });
  const received = Promise.withResolvers<string>();
  const socket = await Bun.connect({
    hostname: "localhost",
    port: TEST_PORT,
    socket: {
      data(_socket, data) {
        received.resolve(data.toString());
      },
    },
  });
  socket.write("hello tcp_server");
  expect(await received.promise).toBe("Hello Tcp Server");
  socket.end();
});
