/** Finding, waiting for and labelling this PR's sandbox instances. */
import { z } from "zod";
import { isTransient } from "./agent37-client";
import type { SandboxContext } from "./context";

/**
 * A creation time as epoch milliseconds, from epoch seconds or milliseconds
 * (a number or numeric string) or an ISO-8601 string.
 */
function toEpochMs(value: number | string | null | undefined) {
  if (value === null || value === undefined || value === "") return undefined;
  const n = Number(value);
  // Epoch seconds stay below 1e12 until the year 33658.
  if (Number.isFinite(n)) return n < 1e12 ? n * 1000 : n;
  const ms = Date.parse(String(value));
  return Number.isNaN(ms) ? undefined : ms;
}

const timestampSchema = z.union([z.number(), z.string()]).nullish();

export const instanceSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+$/),
    status: z.string(),
    metadata: z.record(z.string(), z.unknown()).nullish(),
    // Agent37 documents `created` (epoch seconds); the shell version of this
    // tool sorted on `created_at`, so either is accepted.
    created: timestampSchema,
    created_at: timestampSchema,
  })
  .transform(({ created, created_at, ...rest }) => ({
    ...rest,
    createdMs: toEpochMs(created) ?? toEpochMs(created_at),
  }));
export type Instance = z.infer<typeof instanceSchema>;

// Entries stay unparsed here: the list holds every instance in the account,
// and an unrelated one with an odd shape must not break the commands.
const listPageSchema = z.object({
  data: z.array(z.unknown()),
  next_cursor: z.union([z.string(), z.number()]).nullish(),
  has_more: z.boolean().nullish(),
  page: z.number().nullish(),
});

const MAX_PAGES = 100;

/** A string metadata value, or undefined. */
export function metadataString(
  inst: Instance,
  key: string,
): string | undefined {
  const value = inst.metadata?.[key];
  return typeof value === "string" ? value : undefined;
}

/** This PR's live sandboxes among raw list entries, strictly parsed. */
function sandboxesFor(pr: number, entries: unknown[]): Instance[] {
  const ours = z.object({
    status: z.unknown(),
    metadata: z.object({
      purpose: z.literal("pr-sandbox"),
      pr: z.literal(String(pr)),
    }),
  });
  return entries
    .filter((entry) => {
      const parsed = ours.safeParse(entry);
      return parsed.success && parsed.data.status !== "deleted";
    })
    .map((entry) => instanceSchema.parse(entry));
}

/**
 * Every live sandbox instance for this PR, oldest first, so concurrent runs
 * agree on which duplicate to keep. Agent37 documents GET /instances without
 * pagination; in case it pages, this follows `next_cursor` (sent back as
 * `?cursor=`) or `has_more` with a numeric `page` (`?page=`), and fails rather
 * than report a missing sandbox when it can't tell how to go on.
 */
export async function listInstances(
  ctx: SandboxContext,
  pr: number,
): Promise<Instance[]> {
  const found: Instance[] = [];
  let query = "";
  for (let i = 0; i < MAX_PAGES; i++) {
    const page = await ctx.client.api(
      "GET",
      `/instances${query}`,
      listPageSchema,
    );
    found.push(...sandboxesFor(pr, page.data));
    let next: string;
    if (
      page.next_cursor !== undefined &&
      page.next_cursor !== null &&
      page.next_cursor !== ""
    ) {
      next = `?cursor=${encodeURIComponent(String(page.next_cursor))}`;
    } else if (page.has_more === true && typeof page.page === "number") {
      next = `?page=${page.page + 1}`;
    } else if (page.has_more === true) {
      throw new Error("cannot page through GET /instances");
    } else {
      return found.sort(
        (a, b) =>
          (a.createdMs ?? 0) - (b.createdMs ?? 0) || a.id.localeCompare(b.id),
      );
    }
    if (next === query) throw new Error("cannot page through GET /instances");
    query = next;
  }
  throw new Error("too many pages from GET /instances");
}

/** This PR's sandbox (the oldest, if there are duplicates), or undefined. */
export async function findInstance(
  ctx: SandboxContext,
  pr: number,
): Promise<Instance | undefined> {
  return (await listInstances(ctx, pr))[0];
}

const POLL_MS = 5000;
const POLL_TIMES = 60;

/** Waits until the instance is running, starting it if it is asleep or stopped. */
export async function waitRunning(
  ctx: SandboxContext,
  id: string,
): Promise<void> {
  for (let i = 0; i < POLL_TIMES; i++) {
    let status = "unknown";
    try {
      status = (await ctx.client.api("GET", `/instances/${id}`, instanceSchema))
        .status;
    } catch (err) {
      // A transient API error just means poll again.
      if (!isTransient(err)) throw err;
    }
    if (status === "running") return;
    if (status === "failed" || status === "deleted") {
      throw new Error(`instance ${id} is ${status}`);
    }
    if (status === "sleeping" || status === "stopped") {
      // A repeat start may be refused while the instance wakes; keep polling.
      await ctx.client
        .api("POST", `/instances/${id}/start`, z.unknown())
        .catch(() => undefined);
    }
    await ctx.sleep(POLL_MS);
  }
  throw new Error(`instance ${id} did not reach running`);
}

/**
 * Sets these metadata keys and leaves the others alone: Agent37 merges the
 * keys a PATCH sends into the stored metadata, so concurrent runs can't
 * overwrite each other's keys.
 * https://www.agent37.com/docs/agents-api/instances/edit.md
 */
export async function patchMetadata(
  ctx: SandboxContext,
  id: string,
  changed: Record<string, string>,
): Promise<void> {
  await ctx.client.api("PATCH", `/instances/${id}`, z.unknown(), {
    metadata: changed,
  });
}
