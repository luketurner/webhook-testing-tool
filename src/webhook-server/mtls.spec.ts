import "@/server-only";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import https from "https";
import http2, { type Http2SecureServer } from "node:http2";
import type { AddressInfo } from "net";
import type tls from "tls";
import { getAllRequestEvents } from "@/request-events/model";
import { createHandler } from "@/handlers/model";
import { randomUUID } from "@/util/uuid";
import { createTlsServer } from "./index";
import { rotateTlsCertificate } from "./rotate-tls-certificate";
import { getMtlsTestFixtures, type KeyPair } from "./mtls-test-fixtures";

// AIDEV-NOTE: test-setup.ts's shared listener runs without mTLS, so these
// specs start their own mTLS listeners (plain HTTPS, and HTTP/1.1 + HTTP/2)
// on ephemeral ports, sharing the same Express app and database.

const f = await getMtlsTestFixtures();
const credentials = { key: f.server.key, cert: f.server.cert };
const mtls = { enabled: true, ca: f.ca.cert };

let plainServer: https.Server;
let combinedServer: Http2SecureServer;
let plainPort: number;
let combinedPort: number;

async function listen(server: tls.Server): Promise<number> {
  await new Promise<void>((resolve) => server.listen(0, () => resolve()));
  return (server.address() as AddressInfo).port;
}

beforeAll(async () => {
  plainServer = createTlsServer(credentials, false, mtls) as https.Server;
  combinedServer = createTlsServer(
    credentials,
    true,
    mtls,
  ) as Http2SecureServer;
  plainPort = await listen(plainServer);
  combinedPort = await listen(combinedServer);
});

afterAll(() => {
  plainServer.closeAllConnections();
  plainServer.close();
  combinedServer.close();
});

interface Result {
  status: number;
  body: string;
}

function h1Request(
  port: number,
  path: string,
  client?: KeyPair,
): Promise<Result> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      {
        host: "localhost",
        port,
        path,
        ca: f.ca.cert,
        servername: "localhost",
        agent: false,
        ...(client ? { cert: client.cert, key: client.key } : {}),
      },
      (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => resolve({ status: res.statusCode ?? 0, body }));
      },
    );
    req.on("error", reject);
  });
}

async function h2Request(
  port: number,
  path: string,
  client?: KeyPair,
): Promise<Result> {
  const session = http2.connect(`https://localhost:${port}`, {
    ca: f.ca.cert,
    servername: "localhost",
    ...(client ? { cert: client.cert, key: client.key } : {}),
  });
  try {
    return await new Promise<Result>((resolve, reject) => {
      const req = session.request({ ":method": "GET", ":path": path });
      let status = 0;
      let body = "";
      req.on("response", (h) => (status = Number(h[":status"])));
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => resolve({ status, body }));
      req.on("error", reject);
      req.end();
    });
  } finally {
    session.close();
  }
}

function tlsInfoFor(path: string) {
  const event = getAllRequestEvents().find((e) => e.request_url === path);
  expect(event).toBeDefined();
  return event!.tls_info;
}

const transports = [
  {
    name: "HTTPS listener, HTTP/1.1",
    send: (path: string, client?: KeyPair) =>
      h1Request(plainPort, path, client),
  },
  {
    name: "combined listener, HTTP/1.1",
    send: (path: string, client?: KeyPair) =>
      h1Request(combinedPort, path, client),
  },
  {
    name: "combined listener, HTTP/2",
    send: (path: string, client?: KeyPair) =>
      h2Request(combinedPort, path, client),
  },
];

describe.each(transports)("mTLS recording ($name)", ({ send }) => {
  test("records a CA-signed client certificate as verified", async () => {
    const path = `/mtls-good-${randomUUID()}`;
    expect((await send(path, f.client)).status).toBe(200);
    const info = tlsInfoFor(path);
    expect(info?.clientCertRequested).toBe(true);
    expect(info?.authorized).toBe(true);
    expect(info?.authorizationError ?? null).toBeNull();
    expect(info?.peerCertificate?.subject?.CN).toBe("good-client");
    expect(info?.peerCertificate?.issuer?.CN).toBe("WTT Test CA");
    expect(info?.peerCertificate?.subjectaltname).toBe("DNS:client.example");
    expect(info?.peerCertificate?.fingerprint256).toMatch(
      /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/,
    );
    expect(info?.localCertificate?.subject?.CN).toBe("localhost");
  });

  test("records an untrusted client certificate without refusing it", async () => {
    const path = `/mtls-self-${randomUUID()}`;
    expect((await send(path, f.selfSigned)).status).toBe(200);
    const info = tlsInfoFor(path);
    expect(info?.clientCertRequested).toBe(true);
    expect(info?.authorized).toBe(false);
    expect(info?.authorizationError).toBeTruthy();
    expect(info?.peerCertificate?.subject?.CN).toBe("self-signed-client");
  });

  test("records a missing client certificate without refusing it", async () => {
    const path = `/mtls-none-${randomUUID()}`;
    expect((await send(path)).status).toBe(200);
    const info = tlsInfoFor(path);
    expect(info?.clientCertRequested).toBe(true);
    expect(info?.authorized).toBe(false);
    expect(info?.authorizationError ?? null).toBeNull();
    expect(info?.peerCertificate ?? null).toBeNull();
  });
});

describe.each(transports)("per-handler client CA ($name)", ({ send }) => {
  async function addHandler(path: string, caPem: string) {
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "mTLS handler",
      path,
      method: "GET",
      order: 0,
      mtls_ca: caPem,
      code: `clientCert.requireClientCertVerification();
resp.body = { subject: ctx.clientCertVerification.subject };`,
    });
  }

  test("passes a certificate signed by the handler's CA", async () => {
    const path = `/mtls-handler-good-${randomUUID()}`;
    await addHandler(path, f.ca.cert);
    const res = await send(path, f.client);
    expect(res.status).toBe(200);
    expect(JSON.parse(res.body)).toEqual({ subject: "CN=good-client" });
  });

  test("passes a certificate chained through a sent intermediate", async () => {
    const path = `/mtls-handler-chain-${randomUUID()}`;
    await addHandler(path, f.ca.cert);
    const res = await send(path, {
      cert: f.chainedClient.cert + f.intermediate.cert,
      key: f.chainedClient.key,
    });
    expect(res.status).toBe(200);
    expect(JSON.parse(res.body)).toEqual({ subject: "CN=chained-client" });
  });

  test("returns 403 for a certificate from another CA", async () => {
    const path = `/mtls-handler-other-${randomUUID()}`;
    await addHandler(path, f.otherCa.cert);
    const res = await send(path, f.client);
    expect(res.status).toBe(403);
    expect(JSON.parse(res.body).error).toContain(
      "not signed by a CA trusted by this handler",
    );
  });

  test("returns 403 when no certificate is presented", async () => {
    const path = `/mtls-handler-none-${randomUUID()}`;
    await addHandler(path, f.ca.cert);
    const res = await send(path);
    expect(res.status).toBe(403);
    expect(JSON.parse(res.body).error).toContain(
      "No client certificate presented",
    );
  });
});

describe("mTLS and certificate rotation", () => {
  test("keeps the client CA after the server certificate is rotated", async () => {
    const server = createTlsServer(
      credentials,
      true,
      mtls,
    ) as Http2SecureServer;
    const port = await listen(server);
    try {
      rotateTlsCertificate(server, credentials);
      const path = `/mtls-rotated-${randomUUID()}`;
      expect((await h1Request(port, path, f.client)).status).toBe(200);
      const info = tlsInfoFor(path);
      expect(info?.clientCertRequested).toBe(true);
      expect(info?.authorized).toBe(true);
      expect(info?.peerCertificate?.subject?.CN).toBe("good-client");
    } finally {
      server.close();
    }
  });
});
