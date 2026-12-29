/**
 * A small client for the two Agent37 planes the sandbox uses: the Sandbox API
 * (instances, links) and exec. Every response is checked for its status and
 * parsed with Zod, and every failure names the call that failed.
 */
import { z } from "zod";
import { API_BASE, SANDBOX_BASE } from "./config";

export type FetchLike = (url: string, init: RequestInit) => Promise<Response>;
export type Sleep = (ms: number) => Promise<void>;

/**
 * Error codes that mean the request never ran (or a wake failed) and is safe
 * to send again with backoff.
 * https://www.agent37.com/docs/agents-api/exec.md
 */
const RETRYABLE_CODES = new Set([
  "try_again",
  "wake_failed",
  "wake_timeout",
  "upstream_unreachable",
]);

const MAX_ATTEMPTS = 5;
const REQUEST_TIMEOUT_MS = 120_000;

export class Agent37Error extends Error {
  constructor(
    message: string,
    readonly status: number | undefined,
    readonly code: string | undefined,
  ) {
    super(message);
    this.name = "Agent37Error";
  }
}

/**
 * Whether the same call may well succeed later: a network error (no status), a
 * 5xx, or a retryable code.
 */
export const isTransient = (err: unknown) =>
  err instanceof Agent37Error &&
  (err.status === undefined ||
    err.status >= 500 ||
    (err.code !== undefined && RETRYABLE_CODES.has(err.code)));

const errorBodySchema = z.object({
  error: z.union([z.string(), z.object({ code: z.string() })]),
});

/** Reads `code` from either error envelope: `{"error": "x"}` or `{"error": {"code": "x"}}`. */
export function errorCode(body: string): string | undefined {
  let json: unknown;
  try {
    json = JSON.parse(body);
  } catch {
    return undefined;
  }
  const parsed = errorBodySchema.safeParse(json);
  if (!parsed.success) return undefined;
  const { error } = parsed.data;
  return typeof error === "string" ? error : error.code;
}

export const execResultSchema = z.object({
  exit_code: z.number().int(),
  stdout: z.string(),
  stderr: z.string(),
  truncated: z.boolean().optional(),
});
export type ExecResult = z.infer<typeof execResultSchema>;

const backgroundResultSchema = z.object({ pid: z.number().int().positive() });

/**
 * The exec body takes no `timeout`: a foreground call waits up to 900 s, and a
 * background command has no time limit, so exec.ts enforces its own.
 * https://www.agent37.com/docs/agents-api/exec.md
 */
export interface ExecRequest {
  command: string;
  /**
   * Makes a resend safe: Agent37 answers a repeat with the first run's result
   * instead of running the command again. Required, so retries never start a
   * second copy of a command.
   */
  name: string;
}

/**
 * `safe` calls (reads, edits, deletes, named execs) are retried on network
 * errors and retryable codes. `unsafe` calls (creating an instance) are sent
 * once: a resend could create a second instance.
 */
export type Retry = "safe" | "unsafe";

export interface Agent37ClientOptions {
  apiKey: string;
  fetch: FetchLike;
  sleep: Sleep;
  apiBase?: string;
  sandboxBase?: string;
}

export type Agent37Client = ReturnType<typeof createAgent37Client>;

export function createAgent37Client(options: Agent37ClientOptions) {
  const apiBase = options.apiBase ?? API_BASE;
  const sandboxBase = options.sandboxBase ?? SANDBOX_BASE;

  async function send<T>(
    method: string,
    url: string,
    headers: Record<string, string>,
    body: unknown,
    schema: z.ZodType<T>,
    retry: Retry,
  ): Promise<T> {
    const what = `${method} ${url}`;
    for (let attempt = 1; ; attempt++) {
      const last = retry === "unsafe" || attempt >= MAX_ATTEMPTS;
      let res: Response;
      let text: string;
      try {
        res = await options.fetch(url, {
          method,
          headers: { ...headers, "Content-Type": "application/json" },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        text = await res.text();
      } catch (err) {
        if (last) {
          const reason = err instanceof Error ? err.message : String(err);
          throw new Agent37Error(
            `${what} failed: ${reason}`,
            undefined,
            undefined,
          );
        }
        await options.sleep(backoffMs(attempt));
        continue;
      }
      if (!res.ok) {
        const code = errorCode(text);
        if (!last && code !== undefined && RETRYABLE_CODES.has(code)) {
          await options.sleep(backoffMs(attempt));
          continue;
        }
        throw new Agent37Error(
          `${what} answered ${res.status}: ${text.slice(0, 500)}`,
          res.status,
          code,
        );
      }
      let json: unknown;
      try {
        json = text === "" ? {} : JSON.parse(text);
      } catch {
        throw new Agent37Error(
          `${what} answered non-JSON: ${text.slice(0, 200)}`,
          res.status,
          undefined,
        );
      }
      const parsed = schema.safeParse(json);
      if (!parsed.success) {
        throw new Agent37Error(
          `${what} answered an unexpected shape: ${parsed.error.message}`,
          res.status,
          undefined,
        );
      }
      return parsed.data;
    }
  }

  return {
    /** Calls the Sandbox API at `path` (e.g. `/instances`). */
    api<T>(
      method: string,
      path: string,
      schema: z.ZodType<T>,
      body?: unknown,
      retry: Retry = "safe",
    ): Promise<T> {
      return send(
        method,
        apiBase + path,
        { Authorization: `Bearer ${options.apiKey}` },
        body,
        schema,
        retry,
      );
    },

    /** Runs a command on the instance and waits for it (up to 15 minutes on Agent37's side). */
    exec(id: string, req: ExecRequest): Promise<ExecResult> {
      return send(
        "POST",
        `${sandboxBase}/instances/${id}/exec`,
        { "X-Agent37-Key": options.apiKey },
        req,
        execResultSchema,
        "safe",
      );
    },

    /** Starts a command on the instance and returns its pid at once. */
    async execBackground(id: string, req: ExecRequest): Promise<number> {
      const res = await send(
        "POST",
        `${sandboxBase}/instances/${id}/exec`,
        { "X-Agent37-Key": options.apiKey },
        { ...req, background: true },
        backgroundResultSchema,
        "safe",
      );
      return res.pid;
    },
  };
}

/** 1 s, 2 s, 4 s, 8 s between attempts. */
export const backoffMs = (attempt: number) => 1000 * 2 ** (attempt - 1);
