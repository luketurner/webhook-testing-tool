/**
 * An expiry as Unix seconds, from a number, a numeric string or an ISO-8601
 * string. Anything else is 0 (already expired).
 */
export function parseExpiry(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) ? Math.floor(value) : 0;
  }
  if (typeof value !== "string") return 0;
  if (/^\d+$/.test(value)) return Number(value);
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 0 : Math.floor(ms / 1000);
}

/** Unix seconds as `2027-01-05T06:26:00Z`, the format jq's `todate` printed. */
export const formatExpiry = (seconds: number) =>
  new Date(seconds * 1000).toISOString().replace(/\.\d{3}Z$/, "Z");
