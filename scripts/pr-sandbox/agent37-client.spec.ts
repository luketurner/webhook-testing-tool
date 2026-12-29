import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { Agent37Error, createAgent37Client, errorCode } from "./agent37-client";

function clientWith(responses: (() => Response | Promise<Response>)[]) {
  const sleeps: number[] = [];
  let calls = 0;
  const client = createAgent37Client({
    apiKey: "k",
    fetch: async () => {
      const next = responses[Math.min(calls++, responses.length - 1)]!;
      return next();
    },
    sleep: async (ms) => {
      sleeps.push(ms);
    },
    apiBase: "https://api.test/v1",
    sandboxBase: "https://sandbox.test/v1",
  });
  return { client, sleeps, calls: () => calls };
}

const ok = (data: unknown) => () => Response.json(data);
const fail = (status: number, body: unknown) => () =>
  Response.json(body, { status });

describe("errorCode", () => {
  test("reads both error envelopes", () => {
    expect(errorCode('{"error":{"code":"try_again","message":"x"}}')).toBe(
      "try_again",
    );
    expect(errorCode('{"error":"not_found"}')).toBe("not_found");
    expect(errorCode("<html>")).toBeUndefined();
  });
});

describe("createAgent37Client", () => {
  test("throws on a non-2xx with the method, path, status and body", async () => {
    const { client } = clientWith([
      fail(402, {
        error: { code: "insufficient_balance", message: "add credit" },
      }),
    ]);
    const err = await client
      .api("POST", "/instances", z.unknown(), {}, "unsafe")
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(Agent37Error);
    expect((err as Agent37Error).message).toContain(
      "POST https://api.test/v1/instances answered 402",
    );
    expect((err as Agent37Error).message).toContain("add credit");
    expect((err as Agent37Error).code).toBe("insufficient_balance");
  });

  test("retries retryable codes with backoff", async () => {
    const { client, sleeps } = clientWith([
      fail(409, { error: { code: "try_again" } }),
      fail(503, { error: { code: "wake_timeout" } }),
      ok({ exit_code: 0, stdout: "hi", stderr: "" }),
    ]);
    const res = await client.exec("abc", { command: "echo hi", name: "n" });
    expect(res.stdout).toBe("hi");
    expect(sleeps).toEqual([1000, 2000]);
  });

  test("retries network errors on safe calls", async () => {
    const { client, calls } = clientWith([
      () => Promise.reject(new Error("socket hang up")),
      ok({ data: [] }),
    ]);
    await client.api(
      "GET",
      "/instances",
      z.object({ data: z.array(z.unknown()) }),
    );
    expect(calls()).toBe(2);
  });

  test("never resends an unsafe call", async () => {
    const { client, calls } = clientWith([
      fail(503, { error: { code: "try_again" } }),
      ok({}),
    ]);
    expect(
      client.api("POST", "/instances", z.unknown(), {}, "unsafe"),
    ).rejects.toThrow("answered 503");
    await Bun.sleep(0);
    expect(calls()).toBe(1);
  });

  test("does not retry other errors", async () => {
    const { client, calls } = clientWith([fail(404, { error: "not_found" })]);
    expect(client.api("GET", "/instances/x", z.unknown())).rejects.toThrow(
      "answered 404",
    );
    await Bun.sleep(0);
    expect(calls()).toBe(1);
  });

  test("gives up after five attempts", async () => {
    const { client, calls } = clientWith([
      fail(503, { error: { code: "try_again" } }),
    ]);
    expect(client.api("GET", "/instances", z.unknown())).rejects.toThrow(
      "answered 503",
    );
    await Bun.sleep(10);
    expect(calls()).toBe(5);
  });

  test("rejects a response of the wrong shape", async () => {
    const { client } = clientWith([ok({ exit_code: "0" })]);
    expect(client.exec("abc", { command: "true", name: "n" })).rejects.toThrow(
      "unexpected shape",
    );
  });

  test("sends the key and a name with every exec", async () => {
    let seen: RequestInit | undefined;
    const client = createAgent37Client({
      apiKey: "k",
      fetch: async (_url, init) => {
        seen = init;
        return Response.json({ pid: 1 });
      },
      sleep: async () => {},
    });
    expect(
      await client.execBackground("abc", { command: "x", name: "n1" }),
    ).toBe(1);
    expect(new Headers(seen?.headers).get("X-Agent37-Key")).toBe("k");
    expect(JSON.parse(String(seen?.body))).toEqual({
      command: "x",
      name: "n1",
      background: true,
    });
  });
});
