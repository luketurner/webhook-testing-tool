import "@/server-only";
import { describe, it, expect, afterEach, setDefaultTimeout } from "bun:test";
import https from "https";
import http2, { type Http2SecureServer } from "node:http2";
import tls from "tls";
import crypto from "crypto";
import { readFileSync, rmSync, mkdirSync } from "fs";
import { tmpdir } from "os";
import { join } from "path";
import { assertGeneratedSelfSignedCert } from "@/util/generate-cert";
import { findAvailablePorts } from "@/util/port-finder";
import { createCombinedTlsServer } from "./http2/server";
import { rotateTlsCertificate } from "./rotate-tls-certificate";

setDefaultTimeout(30000);

const cleanups: (() => void)[] = [];

afterEach(() => {
  while (cleanups.length) {
    cleanups.pop()?.();
  }
});

interface CertFiles {
  certPath: string;
  keyPath: string;
  key: Buffer;
  cert: Buffer;
}

async function makeCert(name: string): Promise<CertFiles> {
  const dir = join(tmpdir(), "wtt-rotate-tls-spec", name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const certPath = join(dir, "cert.pem");
  const keyPath = join(dir, "key.pem");
  await assertGeneratedSelfSignedCert(certPath, keyPath);
  return {
    certPath,
    keyPath,
    key: readFileSync(keyPath),
    cert: readFileSync(certPath),
  };
}

async function startHttps(
  port: number,
  { key, cert }: CertFiles,
): Promise<https.Server> {
  const server = https.createServer({ key, cert }, (_req, res) =>
    res.end("ok"),
  );
  cleanups.push(() => {
    server.closeAllConnections();
    server.close();
  });
  await new Promise<void>((resolve) => server.listen(port, () => resolve()));
  return server;
}

async function startH2(
  port: number,
  certs: CertFiles,
): Promise<Http2SecureServer> {
  const server = createCombinedTlsServer(
    { key: certs.key, cert: certs.cert },
    (_req, res) => res.end("ok"),
  );
  cleanups.push(() => server.close());
  await new Promise<void>((resolve) => server.listen(port, () => resolve()));
  return server;
}

function peerFingerprint(
  port: number,
  ca: Buffer[],
  alpn?: string[],
): Promise<string> {
  return new Promise((resolve, reject) => {
    const socket = tls.connect(
      {
        host: "localhost",
        port,
        ca,
        servername: "localhost",
        ALPNProtocols: alpn,
      },
      () => {
        const cert = socket.getPeerCertificate();
        socket.end();
        resolve(cert.fingerprint256 || cert.fingerprint || "");
      },
    );
    socket.on("error", reject);
  });
}

function fingerprintOf(cert: Buffer): string {
  return new crypto.X509Certificate(cert).fingerprint256;
}

/** GET / over an existing agent; resolves with status and the local port used. */
function httpsGet(
  port: number,
  ca: Buffer[],
  agent: https.Agent,
): Promise<{ status: number; localPort: number | undefined }> {
  return new Promise((resolve, reject) => {
    const req = https.get(
      {
        host: "localhost",
        port,
        path: "/",
        agent,
        ca,
        servername: "localhost",
      },
      (res) => {
        const localPort = res.socket.localPort;
        res.resume();
        res.on("end", () =>
          resolve({ status: res.statusCode ?? 0, localPort }),
        );
      },
    );
    req.on("error", reject);
  });
}

function h2Get(client: http2.ClientHttp2Session): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const req = client.request({ ":method": "GET", ":path": "/h2-rotate" });
    let status = 0;
    req.on("response", (h) => (status = Number(h[":status"])));
    req.on("data", () => {});
    req.on("end", () => resolve(status));
    req.on("error", reject);
    req.end();
  });
}

describe("rotateTlsCertificate", () => {
  it("serves the new certificate on the same HTTPS listener", async () => {
    const [port] = await findAvailablePorts(4600, 4999, 1);
    const a = await makeCert("https-a");
    const b = await makeCert("https-b");
    const server = await startHttps(port, a);

    expect(await peerFingerprint(port, [a.cert, b.cert])).toBe(
      fingerprintOf(a.cert),
    );

    rotateTlsCertificate(server, { key: b.key, cert: b.cert });

    expect(server.listening).toBe(true);
    expect(await peerFingerprint(port, [a.cert, b.cert])).toBe(
      fingerprintOf(b.cert),
    );
  });

  it("keeps an open HTTPS keep-alive connection working across the swap", async () => {
    const [port] = await findAvailablePorts(4600, 4999, 1);
    const a = await makeCert("keepalive-a");
    const b = await makeCert("keepalive-b");
    const server = await startHttps(port, a);

    const agent = new https.Agent({ keepAlive: true, maxSockets: 1 });
    cleanups.push(() => agent.destroy());

    const before = await httpsGet(port, [a.cert, b.cert], agent);
    expect(before.status).toBe(200);

    rotateTlsCertificate(server, { key: b.key, cert: b.cert });

    const after = await httpsGet(port, [a.cert, b.cert], agent);
    expect(after.status).toBe(200);
    // Same client socket: the connection was not dropped by the swap.
    expect(after.localPort).toBe(before.localPort);
  });

  it("rotates the HTTP/2 listener and keeps an open session working", async () => {
    const [port] = await findAvailablePorts(4600, 4999, 1);
    const a = await makeCert("h2-a");
    const b = await makeCert("h2-b");
    const server = await startH2(port, a);

    const session = http2.connect(`https://localhost:${port}`, {
      ca: [a.cert, b.cert],
      servername: "localhost",
    });
    cleanups.push(() => session.close());

    expect(await h2Get(session)).toBe(200);
    expect(await peerFingerprint(port, [a.cert, b.cert], ["h2"])).toBe(
      fingerprintOf(a.cert),
    );

    rotateTlsCertificate(server, { key: b.key, cert: b.cert });

    // The session opened before the swap still completes requests.
    expect(await h2Get(session)).toBe(200);
    expect(session.closed).toBe(false);
    // New handshakes get the new certificate.
    expect(await peerFingerprint(port, [a.cert, b.cert], ["h2"])).toBe(
      fingerprintOf(b.cert),
    );
  });

  it("rotates the combined listener for both HTTP/1.1 and HTTP/2 clients", async () => {
    const [port] = await findAvailablePorts(4600, 4999, 1);
    const a = await makeCert("combined-a");
    const b = await makeCert("combined-b");
    const server = await startH2(port, a);
    const ca = [a.cert, b.cert];

    expect(await peerFingerprint(port, ca, ["http/1.1"])).toBe(
      fingerprintOf(a.cert),
    );
    expect(await peerFingerprint(port, ca, ["h2"])).toBe(fingerprintOf(a.cert));

    rotateTlsCertificate(server, { key: b.key, cert: b.cert });

    expect(await peerFingerprint(port, ca, ["http/1.1"])).toBe(
      fingerprintOf(b.cert),
    );
    expect(await peerFingerprint(port, ca, ["h2"])).toBe(fingerprintOf(b.cert));

    const agent = new https.Agent({ keepAlive: false });
    cleanups.push(() => agent.destroy());
    expect((await httpsGet(port, ca, agent)).status).toBe(200);
  });

  it("throws on a mismatched key and keeps serving the old certificate", async () => {
    const [port] = await findAvailablePorts(4600, 4999, 1);
    const a = await makeCert("mismatch-a");
    const b = await makeCert("mismatch-b");
    const server = await startHttps(port, a);

    expect(() =>
      rotateTlsCertificate(server, { key: a.key, cert: b.cert }),
    ).toThrow();

    expect(server.listening).toBe(true);
    expect(await peerFingerprint(port, [a.cert, b.cert])).toBe(
      fingerprintOf(a.cert),
    );
  });
});
