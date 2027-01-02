import { describe, expect, test } from "bun:test";
import type { TcpHandler } from "@/tcp-handlers/schema";
import { randomUUID } from "@/util/uuid";
import { runTcpHandler } from "./run-tcp-handler";

const handler = (code: string): TcpHandler => ({
  id: randomUUID(),
  version_id: "1",
  name: "TCP",
  code,
  enabled: true,
});

describe("runTcpHandler()", () => {
  test("TCP handlers can't be ES modules", async () => {
    const result = await runTcpHandler(
      handler(`import { x } from "@handlers/helpers"; send(x);`),
      "data",
      () => true,
    );
    expect(result.status).toBe("error");
    expect(result.error_message).toBe(
      "Only HTTP handlers can use import and export",
    );
  });

  test("script TCP handlers still run", async () => {
    const sent: string[] = [];
    const result = await runTcpHandler(
      handler(`send("echo: " + data);`),
      "hi",
      (bytes) => {
        sent.push(Buffer.from(bytes).toString());
        return true;
      },
    );
    expect(result.status).toBe("success");
    expect(sent).toEqual(["echo: hi"]);
  });
});
