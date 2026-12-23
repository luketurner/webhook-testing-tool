import "@/server-only";
import type { TlsCredentials } from "./rotate-tls-certificate";

export interface RotatableListener {
  name: string;
  /** Swaps the certificate on the live listener. Throws if it can't. */
  rotate: (credentials: TlsCredentials) => void;
}

export interface CertificateSource {
  renewIfNeeded: () => Promise<boolean>;
  loadCredentials: () => Promise<TlsCredentials>;
}

/**
 * Builds a function that renews the certificate if needed and rotates it onto
 * every listener. Each listener is rotated independently, so one failure does
 * not stop the others. If any rotation fails, `rotationPending` stays set and
 * the next call retries rotation (renewIfNeeded() has already stored the new
 * certificate, so it would otherwise never report a renewal again). Throws
 * after attempting all listeners if any failed.
 */
export function createRenewAndRotate(
  source: CertificateSource,
  listeners: RotatableListener[],
) {
  let rotationPending = false;

  return async function renewAndRotate(): Promise<void> {
    if (!rotationPending) {
      console.log("Checking ACME certificate for renewal");
      if (!(await source.renewIfNeeded())) {
        console.log("Certificate renewal not needed yet");
        return;
      }
      console.log("Certificate renewed successfully.");
      rotationPending = true;
    } else {
      console.log("Retrying pending TLS certificate rotation");
    }

    const credentials = await source.loadCredentials();
    const failed: string[] = [];
    for (const { name, rotate } of listeners) {
      try {
        rotate(credentials);
        console.log(`${name} listener: certificate rotated in place`);
      } catch (error) {
        failed.push(name);
        console.error(`${name} listener: certificate rotation failed:`, error);
      }
    }

    if (failed.length > 0) {
      throw new Error(
        `TLS certificate rotation failed for: ${failed.join(", ")} (will retry)`,
      );
    }
    rotationPending = false;
  };
}
