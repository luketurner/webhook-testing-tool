/**
 * Headers that describe a response body, or say how to cache it. They're
 * dropped when the body they were set for is replaced.
 */
export const BODY_HEADERS: ReadonlySet<string> = new Set([
  "accept-ranges",
  "age",
  "cache-control",
  "cdn-cache-control",
  "content-disposition",
  "content-digest",
  "content-encoding",
  "content-language",
  "content-length",
  "content-location",
  "content-md5",
  "content-range",
  "content-type",
  "digest",
  "etag",
  "expires",
  "last-modified",
  "pragma",
  "repr-digest",
  "surrogate-control",
]);
