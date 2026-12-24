import "@/server-only";
import { validateHeaderName, validateHeaderValue } from "node:http";
import { z } from "zod/v4";
import { base64Schema, type Base64 } from "@/util/base64";
import { HTTP_METHODS, isAbsoluteHttpUrl } from "@/util/http";
import { kvListSchema, type KVList } from "@/util/kv-list";

const DEFAULT_TIMEOUT_MS = 30_000;
// setTimeout() fires immediately for delays that don't fit in 32 bits.
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

const baseUrlSchema = z
  .string("must be a string")
  .refine(isAbsoluteHttpUrl, "must be a full http:// or https:// URL")
  .transform((value) => new URL(value))
  .refine(
    (url) => !url.username && !url.password,
    "must not contain credentials; set an Authorization header instead",
  );

const pairsSchema = (example: string) =>
  z
    .unknown()
    .refine((value) => kvListSchema(z.string()).safeParse(value).success, {
      message: `must be a list of [name, value] string pairs, e.g. ${example}`,
    })
    .transform((value) => value as KVList<string>);

function isValidHeader([name, value]: [string, string]): boolean {
  try {
    validateHeaderName(name);
    validateHeaderValue(name, value);
    return true;
  } catch {
    return false;
  }
}

const forwardRequestSchema = z.object(
  {
    method: z.enum(HTTP_METHODS, `must be one of ${HTTP_METHODS.join(", ")}`),
    // AIDEV-NOTE: Not isAbsolutePath(), which rejects "//": clients do send
    // such paths, and buildTargetUrl() can't be made to change host by one.
    url: z
      .string("must be a string")
      .startsWith(
        "/",
        "must be a path starting with /; the host comes from the base URL",
      ),
    headers: pairsSchema('[...req.headers, ["x-name", "value"]]').superRefine(
      (headers, ctx) => {
        for (const header of headers) {
          if (isValidHeader(header)) continue;
          ctx.addIssue({
            code: "custom",
            message: `contains an invalid name or value for ${JSON.stringify(header[0])}`,
          });
        }
      },
    ),
    query: pairsSchema('[...req.query, ["name", "value"]]'),
    body: z
      .unknown()
      .refine((value) => base64Schema.nullish().safeParse(value).success, {
        message: "must be a base64 string (use btoa() to encode text)",
      })
      .transform((value) => value as Base64 | null | undefined),
  },
  "must be an object like req",
);

const forwardOptionsSchema = z.strictObject({
  /** Send the client's Host header instead of the target's. */
  preserveHost: z.boolean().default(false),
  /** Forward the path without the handler's mount prefix. */
  stripPrefix: z.boolean().default(false),
  /** Milliseconds to wait for the complete response. */
  timeout: z
    .number()
    .positive()
    .max(MAX_TIMEOUT_MS)
    .default(DEFAULT_TIMEOUT_MS),
  /** Skip TLS certificate verification. */
  insecure: z.boolean().default(false),
});

export type ForwardRequest = z.output<typeof forwardRequestSchema>;
export type ForwardOptions = z.output<typeof forwardOptionsSchema>;

function parseArgument<T extends z.ZodType>(
  name: string,
  schema: T,
  value: unknown,
): z.output<T> {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const problems = result.error.issues.map(
    (issue) => `${[name, ...issue.path].join(".")}: ${issue.message}`,
  );
  throw new TypeError(`forward() ${problems.join("; ")}`);
}

export const parseBaseUrl = (value: unknown): URL =>
  parseArgument("baseUrl", baseUrlSchema, value);

export const parseForwardRequest = (value: unknown): ForwardRequest =>
  parseArgument("request", forwardRequestSchema, value);

export const parseForwardOptions = (value: unknown): ForwardOptions =>
  parseArgument("options", forwardOptionsSchema, value);
