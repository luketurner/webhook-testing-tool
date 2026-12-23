import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  spyOn,
  test,
} from "bun:test";
import express from "express";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { createAcmeChallengeHandler } from "./acme-challenge";

const KNOWN_TOKEN = "Known_token-123";
const KEY_AUTHORIZATION = `${KNOWN_TOKEN}.account-key-thumbprint`;

describe("createAcmeChallengeHandler()", () => {
  let server: Server;
  let baseUrl: string;
  const lookups: string[] = [];
  const logLines: string[] = [];
  const record = (...args: unknown[]) => {
    logLines.push(...args.join(" ").split("\n"));
  };
  let logSpy: ReturnType<typeof spyOn>;
  let warnSpy: ReturnType<typeof spyOn>;

  beforeAll(async () => {
    const app = express();
    app.get(
      "/.well-known/acme-challenge/:token",
      createAcmeChallengeHandler((token) => {
        lookups.push(token);
        return token === KNOWN_TOKEN ? KEY_AUTHORIZATION : undefined;
      }),
    );
    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => resolve());
    });
    const { port } = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${port}/.well-known/acme-challenge`;
  });

  afterAll(() => {
    server.close();
  });

  beforeEach(() => {
    lookups.length = 0;
    logLines.length = 0;
    logSpy = spyOn(console, "log").mockImplementation(record);
    warnSpy = spyOn(console, "warn").mockImplementation(record);
  });

  afterEach(() => {
    logSpy.mockRestore();
    warnSpy.mockRestore();
  });

  test("serves the key authorization for a known token", async () => {
    const response = await fetch(`${baseUrl}/${KNOWN_TOKEN}`);

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toStartWith("text/plain");
    expect(await response.text()).toBe(KEY_AUTHORIZATION);
    expect(logLines).toEqual([
      `Serving ACME challenge for token: "${KNOWN_TOKEN}"`,
    ]);
  });

  test("returns 404 and logs one line for an unknown token", async () => {
    const response = await fetch(`${baseUrl}/unknown-token`);

    expect(response.status).toBe(404);
    expect(await response.text()).toBe("Not found");
    expect(logLines).toEqual([
      'No ACME challenge found for token: "unknown-token"',
    ]);
  });

  test.each([
    ["a line feed", "abc%0Afake-line"],
    ["a trailing line feed", `${KNOWN_TOKEN}%0A`],
    ["a carriage return", "abc%0Dfake-line"],
    ["a terminal escape", "abc%1B%5B31m"],
    ["a C1 control character", "abc%C2%9B31m"],
    ["a character outside base64url", "abc="],
  ])(
    "returns 404 without a lookup or log line for a token with %s",
    async (_name, encodedToken) => {
      const response = await fetch(`${baseUrl}/${encodedToken}`);

      expect(response.status).toBe(404);
      expect(await response.text()).toBe("Not found");
      expect(lookups).toEqual([]);
      expect(logLines).toEqual([]);
    },
  );
});
