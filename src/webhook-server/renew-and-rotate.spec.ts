import "@/server-only";
import { describe, it, expect } from "bun:test";
import type tls from "tls";
import { createRenewAndRotate } from "./renew-and-rotate";

function fakeServer(failures: { count: number }) {
  const calls: unknown[] = [];
  const server = {
    setSecureContext: (opts: unknown) => {
      calls.push(opts);
      if (failures.count > 0) {
        failures.count--;
        throw new Error("boom");
      }
    },
  } as unknown as tls.Server;
  return { server, calls };
}

describe("createRenewAndRotate", () => {
  it("rotates the other listener and retries the failed one on the next check", async () => {
    let renewals = 0;
    const https = fakeServer({ count: 1 });
    const h2 = fakeServer({ count: 0 });
    const renewAndRotate = createRenewAndRotate(
      {
        renewIfNeeded: async () => ++renewals === 1,
        loadCredentials: async () => ({ key: "k", cert: "c" }),
      },
      [
        { name: "HTTPS", server: https.server },
        { name: "HTTP/2", server: h2.server },
      ],
    );

    await expect(renewAndRotate()).rejects.toThrow("HTTPS");
    expect(https.calls).toHaveLength(1);
    expect(h2.calls).toHaveLength(1);

    // Pending rotation is retried without asking for another renewal.
    await renewAndRotate();
    expect(renewals).toBe(1);
    expect(https.calls).toHaveLength(2);
    expect(h2.calls).toHaveLength(2);

    // Cleared after success: back to normal renewal checks.
    await renewAndRotate();
    expect(renewals).toBe(2);
    expect(https.calls).toHaveLength(2);
  });
});
