import "@/server-only";
import { describe, expect, test } from "bun:test";
import https from "https";
import http2 from "node:http2";
import tls from "tls";
import { getAllRequestEvents } from "@/request-events/model";
import { createHandler } from "@/handlers/model";
import { readFileSync } from "fs";
import { TEST_CERT_PATH, TEST_SSL_PORT } from "@/test-config";
import { randomUUID } from "@/util/uuid";

// AIDEV-NOTE: test-setup.ts starts the webhook server with SSL and HTTP/2 both
// enabled, so TEST_SSL_PORT is the combined HTTP/1.1 + HTTP/2 TLS listener.

const TEST_CA = readFileSync(TEST_CERT_PATH);

interface Result {
  status: number;
  body: string;
  alpn: string | false | null | undefined;
}

function h1Request(
  path: string,
  headers: https.RequestOptions["headers"] = {},
): Promise<Result> {
  return new Promise((resolve, reject) => {
    // https.RequestOptions doesn't declare ALPNProtocols, but the options are
    // passed through to tls.connect().
    const options: https.RequestOptions &
      Pick<tls.ConnectionOptions, "ALPNProtocols"> = {
      host: "localhost",
      port: TEST_SSL_PORT,
      path,
      headers,
      ca: TEST_CA,
      servername: "localhost",
      // A fresh connection per request so ALPN is negotiated each time.
      agent: false,
      ALPNProtocols: ["http/1.1"],
    };
    const req = https.get(options, (res) => {
      const alpn = (res.socket as tls.TLSSocket).alpnProtocol;
      let body = "";
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body, alpn }));
    });
    req.on("error", reject);
  });
}

async function h2Request(
  path: string,
  headers: http2.OutgoingHttpHeaders = {},
): Promise<Result> {
  const client = http2.connect(`https://localhost:${TEST_SSL_PORT}`, {
    ca: TEST_CA,
    servername: "localhost",
  });
  try {
    return await new Promise<Result>((resolve, reject) => {
      const req = client.request({
        ":method": "GET",
        ":path": path,
        ...headers,
      });
      let status = 0;
      let body = "";
      req.on("response", (h) => (status = Number(h[":status"])));
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => resolve({ status, body, alpn: client.alpnProtocol }));
      req.on("error", reject);
      req.end();
    });
  } finally {
    client.close();
  }
}

/** Raw HTTP/1.1 over TLS with no ALPN offered; resolves with everything read. */
function rawTlsRequest(path: string, alpn?: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      {
        host: "localhost",
        port: TEST_SSL_PORT,
        ca: TEST_CA,
        servername: "localhost",
        ALPNProtocols: alpn,
      },
      () => {
        socket.write(
          `GET ${path} HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n`,
        );
      },
    );
    let data = "";
    socket.on("data", (chunk) => (data += chunk));
    socket.on("end", () => resolve(data));
    socket.on("close", () => resolve(data));
    socket.on("error", reject);
  });
}

function eventsFor(url: string) {
  return getAllRequestEvents().filter((e) => e.request_url === url);
}

describe("shared HTTP/1.1 + HTTP/2 TLS port", () => {
  test("HTTP/1.1 negotiates http/1.1 and is recorded once by Express", async () => {
    const result = await h1Request("/shared-h1");
    expect(result.status).toBe(200);
    expect(result.alpn).toBe("http/1.1");
    expect(JSON.parse(result.body)).toEqual({ status: 200 });

    const events = eventsFor("/shared-h1");
    expect(events).toHaveLength(1);
    expect(events[0].http_version).toBe("1.1");
    expect(events[0].http2_info ?? null).toBeNull();
  });

  test("HTTP/1.1 requests capture TLS info", async () => {
    await h1Request("/shared-h1-tls");
    const [event] = eventsFor("/shared-h1-tls");
    expect(event?.tls_info).not.toBeNull();
    expect(event?.tls_info?.protocol).toMatch(/^TLSv1/);
    expect(event?.tls_info?.cipher?.name).toBeTruthy();
    expect(event?.tls_info?.alpnProtocol).toBe("http/1.1");
    expect(event?.tls_info?.serverName).toBe("localhost");
    expect(event?.tls_info?.localCertificate?.subject?.CN).toBe("localhost");
    expect(event?.tls_info?.localCertificate?.fingerprint256).toBeTruthy();
  });

  test("HTTP/2 negotiates h2 on the same port and is recorded once", async () => {
    const result = await h2Request("/shared-h2");
    expect(result.status).toBe(200);
    expect(result.alpn).toBe("h2");

    // Give a stray duplicate (from Bun's extra 'request' event) time to land.
    await Bun.sleep(100);
    const events = eventsFor("/shared-h2");
    expect(events).toHaveLength(1);
    expect(events[0].http_version).toBe("2.0");
    expect(events[0].http2_info?.alpn_protocol).toBe("h2");
    expect(events[0].tls_info).not.toBeNull();
    expect(events[0].tls_info?.alpnProtocol).toBe("h2");
    expect(events[0].tls_info?.serverName).toBe("localhost");
    expect(events[0].tls_info?.localCertificate?.subject?.CN).toBe("localhost");
  });

  test("HTTP/1.1 and HTTP/2 requests interleave on the same port", async () => {
    const [h1, h2] = await Promise.all([
      h1Request("/shared-mixed"),
      h2Request("/shared-mixed"),
    ]);
    expect(h1.status).toBe(200);
    expect(h2.status).toBe(200);

    await Bun.sleep(100);
    const versions = eventsFor("/shared-mixed")
      .map((e) => e.http_version)
      .sort();
    expect(versions).toEqual(["1.1", "2.0"]);
  });

  test("HTTP/2 request with an unknown Expect header gets a normal response", async () => {
    const result = await h2Request("/shared-h2-expect", { expect: "foo" });
    expect(result.status).toBe(200);

    await Bun.sleep(100);
    expect(eventsFor("/shared-h2-expect")).toHaveLength(1);
  });

  test("HTTP/2 POST with a large body completes and is recorded in full", async () => {
    const payload = Buffer.alloc(200 * 1024, "a");
    const client = http2.connect(`https://localhost:${TEST_SSL_PORT}`, {
      ca: TEST_CA,
      servername: "localhost",
    });
    try {
      const status = await new Promise<number>((resolve, reject) => {
        const req = client.request({
          ":method": "POST",
          ":path": "/shared-h2-large",
          "content-type": "application/octet-stream",
        });
        let code = 0;
        req.on("response", (h) => (code = Number(h[":status"])));
        req.on("data", () => {});
        req.on("end", () => resolve(code));
        req.on("error", reject);
        req.end(payload);
      });
      expect(status).toBe(200);
    } finally {
      client.close();
    }

    await Bun.sleep(100);
    const events = eventsFor("/shared-h2-large");
    expect(events).toHaveLength(1);
    const body = events[0].request_body;
    expect(body).toBeTruthy();
    expect(Buffer.from(body ?? "", "base64").length).toBe(payload.length);
  });

  test("HTTP/2 POST with an unknown Expect header and a large body completes and is recorded in full", async () => {
    const payload = Buffer.alloc(200 * 1024, "a");
    const client = http2.connect(`https://localhost:${TEST_SSL_PORT}`, {
      ca: TEST_CA,
      servername: "localhost",
    });
    try {
      const status = await new Promise<number>((resolve, reject) => {
        const req = client.request({
          ":method": "POST",
          ":path": "/shared-h2-expect-large",
          "content-type": "application/octet-stream",
          expect: "foo",
        });
        let code = 0;
        req.on("response", (h) => (code = Number(h[":status"])));
        req.on("data", () => {});
        req.on("end", () => resolve(code));
        req.on("error", reject);
        req.end(payload);
      });
      expect(status).toBe(200);
    } finally {
      client.close();
    }

    await Bun.sleep(100);
    const events = eventsFor("/shared-h2-expect-large");
    expect(events).toHaveLength(1);
    const body = events[0].request_body;
    expect(body).toBeTruthy();
    expect(Buffer.from(body ?? "", "base64").length).toBe(payload.length);
  });

  test("HTTP/1.1 request with an unknown Expect header gets 417", async () => {
    // Matches Node's default for unsupported Expect values.
    const result = await h1Request("/shared-h1-expect", { expect: "foo" });
    expect(result.status).toBe(417);
  });

  test("clients that offer no ALPN fall back to HTTP/1.1", async () => {
    const response = await rawTlsRequest("/shared-no-alpn");
    expect(response.startsWith("HTTP/1.1 200")).toBe(true);
    expect(eventsFor("/shared-no-alpn")).toHaveLength(1);
  });

  test("resp.socket raw writes still work over HTTP/1.1", async () => {
    createHandler({
      id: randomUUID(),
      version_id: "1",
      name: "raw socket",
      method: "GET",
      path: "/shared-raw",
      code: `resp.socket = "HTTP/1.1 418 I'm a teapot\\r\\nContent-Length: 3\\r\\n\\r\\nraw";`,
      order: 0,
    });

    const response = await rawTlsRequest("/shared-raw", ["http/1.1"]);
    expect(response).toBe(
      "HTTP/1.1 418 I'm a teapot\r\nContent-Length: 3\r\n\r\nraw",
    );
  });
});
