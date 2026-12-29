/** Finding, waiting for and labelling this PR's sandbox instances. */
import { z } from "zod";
import type { SandboxContext } from "./context";

export const instanceSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+$/),
  status: z.string(),
  metadata: z.record(z.string(), z.unknown()).nullish(),
  created: z.number().optional(),
});
export type Instance = z.infer<typeof instanceSchema>;

const listPageSchema = z.object({
  data: z.array(instanceSchema),
  next_cursor: z.union([z.string(), z.number()]).nullish(),
  has_more: z.boolean().optional(),
  page: z.number().optional(),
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

const isSandboxFor = (pr: number) => (inst: Instance) =>
  metadataString(inst, "purpose") === "pr-sandbox" &&
  metadataString(inst, "pr") === String(pr) &&
  inst.status !== "deleted";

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
    found.push(...page.data.filter(isSandboxFor(pr)));
    let next: string;
    if (
      page.next_cursor !== undefined &&
      page.next_cursor !== null &&
      page.next_cursor !== ""
    ) {
      next = `?cursor=${encodeURIComponent(String(page.next_cursor))}`;
    } else if (page.has_more === true && page.page !== undefined) {
      next = `?page=${page.page + 1}`;
    } else if (page.has_more === true) {
      throw new Error("cannot page through GET /instances");
    } else {
      return found.sort(
        (a, b) =>
          (a.created ?? 0) - (b.created ?? 0) || a.id.localeCompare(b.id),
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
    } catch {
      // A transient API error just means poll again.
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
