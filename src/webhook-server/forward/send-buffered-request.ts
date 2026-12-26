import "@/server-only";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import type { HttpMethod } from "@/util/http";
import { fromFlatArray, type KVList } from "@/util/kv-list";
import { BadGatewayError, GatewayTimeoutError } from "../errors";
import { groupHeaderValues } from "../header-values";

export interface BufferedRequest {
  url: URL;
  method: HttpMethod;
  headers: KVList<string>;
  body: Buffer | null;
  timeout: number;
  insecure: boolean;
}

export interface BufferedResponse {
  status: number;
  statusMessage: string | null;
  headers: KVList<string>;
  body: Buffer;
}

/**
 * Sends one HTTP request and buffers the response. Nothing is added to the
 * request headers, redirects aren't followed, and bodies aren't decompressed.
 *
 * Throws GatewayTimeoutError if the complete response takes longer than
 * `timeout`, and BadGatewayError for any other failure.
 */
// AIDEV-NOTE: Not fetch(): Bun's rejects GET requests with a body, merges
// repeated headers, and adds its own User-Agent and Accept.
export function sendBufferedRequest({
  url,
  method,
  headers,
  body,
  timeout,
  insecure,
}: BufferedRequest): Promise<BufferedResponse> {
  return new Promise((resolve, reject) => {
    const hostname = url.hostname.replace(/^\[|\]$/g, "");
    const options: https.RequestOptions = {
      hostname,
      port: url.port || undefined,
      path: url.pathname + url.search,
      method,
      agent: false,
      setHost: false,
    };
    const req =
      url.protocol === "https:"
        ? https.request({
            ...options,
            rejectUnauthorized: !insecure,
            // Otherwise the certificate would be checked against the Host
            // header, which is the client's when `preserveHost` is set.
            servername: isIP(hostname) ? "" : hostname,
          })
        : http.request(options);

    const timer = setTimeout(() => {
      reject(
        new GatewayTimeoutError(
          `No complete response from ${url.origin} within ${timeout} ms`,
        ),
      );
      req.destroy();
    }, timeout);

    // Once the promise has settled, later calls to this have no effect.
    const fail = (reason: string) => {
      clearTimeout(timer);
      reject(
        new BadGatewayError(`Failed to forward to ${url.origin}: ${reason}`),
      );
      req.destroy();
    };

    for (const [name, value] of groupHeaderValues(headers)) {
      req.setHeader(name, value);
    }

    req.on("error", (error) => fail(error.message));
    // A 101 arrives here instead of as a "response".
    req.on("upgrade", (_res, socket) => {
      socket.destroy();
      fail("the server switched protocols, which isn't supported");
    });
    req.on("response", (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("error", () => fail("the connection closed mid-response"));
      res.on("end", () => {
        const status = res.statusCode ?? 0;
        // The request log can't store a status outside this range.
        if (status < 100 || status > 999) {
          fail(`invalid response status ${status}`);
          return;
        }
        clearTimeout(timer);
        resolve({
          status,
          statusMessage: res.statusMessage || null,
          headers: fromFlatArray<string>(res.rawHeaders),
          body: Buffer.concat(chunks),
        });
      });
    });
    req.end(body ?? undefined);
  });
}
