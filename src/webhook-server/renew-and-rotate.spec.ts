import "@/server-only";
import { describe, it, expect } from "bun:test";
import { createRenewAndRotate } from "./renew-and-rotate";
import type { TlsCredentials } from "./rotate-tls-certificate";

function fakeListener(failures: { count: number }) {
  const calls: TlsCredentials[] = [];
  const rotate = (credentials: TlsCredentials) => {
    calls.push(credentials);
    if (failures.count > 0) {
      failures.count--;
      throw new Error("boom");
    }
  };
  return { rotate, calls };
}

describe("createRenewAndRotate", () => {
  it("rotates the other listener and retries the failed one on the next check", async () => {
    let renewals = 0;
    const https = fakeListener({ count: 1 });
    const smtp = fakeListener({ count: 0 });
    const renewAndRotate = createRenewAndRotate(
      {
        renewIfNeeded: async () => ++renewals === 1,
        loadCredentials: async () => ({ key: "k", cert: "c" }),
      },
      [
        { name: "HTTPS", rotate: https.rotate },
        { name: "SMTP", rotate: smtp.rotate },
      ],
    );

    await expect(renewAndRotate()).rejects.toThrow("HTTPS");
    expect(https.calls).toHaveLength(1);
    expect(smtp.calls).toHaveLength(1);

    // Pending rotation is retried without asking for another renewal.
    await renewAndRotate();
    expect(renewals).toBe(1);
    expect(https.calls).toHaveLength(2);
    expect(smtp.calls).toHaveLength(2);

    // Cleared after success: back to normal renewal checks.
    await renewAndRotate();
    expect(renewals).toBe(2);
    expect(https.calls).toHaveLength(2);
  });
});
