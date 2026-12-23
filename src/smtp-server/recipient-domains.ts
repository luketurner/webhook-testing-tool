import "@/server-only";
import { domainToASCII } from "url";

function normalizeDomain(domain: string): string {
  const lower = domain.trim().toLowerCase();
  // Compare internationalized domains in one form, however they were written.
  return domainToASCII(lower) || lower;
}

/**
 * Whether mail for `address` should be accepted. An empty allowlist accepts
 * every address; otherwise the domain must match an entry exactly.
 */
export function isRecipientAccepted(
  address: string,
  allowedDomains: string[],
): boolean {
  if (allowedDomains.length === 0) return true;
  const at = address.lastIndexOf("@");
  if (at === -1) return false;
  const domain = normalizeDomain(address.slice(at + 1));
  return allowedDomains.some((allowed) => normalizeDomain(allowed) === domain);
}
