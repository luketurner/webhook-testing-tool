/**
 * The sandbox commands. Each returns the JSON object the CLI prints. The
 * signed link and admin password in that output are secrets: they go only in
 * the private project thread, never on GitHub.
 */
import { z } from "zod";
import {
  ADMIN_USERNAME,
  DASHBOARD_PORT,
  LINK_RENEW_WITHIN_SECONDS,
  LINK_TTL_SECONDS,
  instanceCreateBody,
} from "./config";
import { Agent37Error } from "./agent37-client";
import type { SandboxContext } from "./context";
import {
  ENV_PATH,
  LOG_PATH,
  START_SCRIPT_PATH,
  deployScript,
} from "./deploy-script";
import { RemoteScriptError, runLong, runScript } from "./exec";
import { formatExpiry, parseExpiry } from "./expiry";
import {
  type Instance,
  findInstance,
  instanceSchema,
  listInstances,
  metadataString,
  patchMetadata,
  waitRunning,
} from "./instances";
import { parseDeploySha } from "./parse-deploy-output";

const DEPLOY_TIMEOUT_SECONDS = 900;
// start.sh may wait up to 300 s for the deploy lock.
const START_TIMEOUT_SECONDS = 330;
const APP_CHECKS = 30;
const APP_CHECK_INTERVAL_MS = 3000;

const signedUrlSchema = z.object({
  url: z.string(),
  expires_at: z.union([z.number(), z.string()]),
});

interface Link {
  url: string;
  expiresAt: number;
}

/** Mints a signed dashboard link. Records nothing: the caller saves the expiry. */
async function mintLink(ctx: SandboxContext, id: string): Promise<Link> {
  const res = await ctx.client.api(
    "POST",
    `/instances/${id}/signed-url`,
    signedUrlSchema,
    { port: DASHBOARD_PORT, ttl_seconds: LINK_TTL_SECONDS },
  );
  return { url: res.url, expiresAt: parseExpiry(res.expires_at) };
}

/**
 * Creates the instance, then keeps the oldest if a concurrent run created one
 * too, deleting the others.
 */
async function createInstance(
  ctx: SandboxContext,
  pr: number,
): Promise<Instance> {
  const mine = await ctx.client.api(
    "POST",
    "/instances",
    instanceSchema,
    instanceCreateBody(pr),
    "unsafe",
  );
  const all = await listInstances(ctx, pr);
  for (const extra of all.slice(1)) {
    // The other run may have deleted it already.
    await ctx.client
      .api("DELETE", `/instances/${extra.id}`, z.unknown())
      .catch(() => undefined);
  }
  // The other run's cleanup may have deleted ours since we listed: look again.
  return (await findInstance(ctx, pr)) ?? all[0] ?? mine;
}

async function waitForApp(ctx: SandboxContext, id: string): Promise<void> {
  for (let i = 0; i < APP_CHECKS; i++) {
    try {
      await runScript(
        ctx,
        id,
        `curl -fsS -o /dev/null http://localhost:${DASHBOARD_PORT}/`,
        15,
      );
      return;
    } catch {
      await ctx.sleep(APP_CHECK_INTERVAL_MS);
    }
  }
  const log = await runScript(ctx, id, `tail -n 40 "${LOG_PATH}"`).catch(
    () => "",
  );
  throw new RemoteScriptError(
    `the app on ${id} did not answer on port ${DASHBOARD_PORT}`,
    log.trimEnd(),
  );
}

export type UpResult =
  | { exists: false }
  | {
      instance: string;
      created: boolean;
      sha: string;
      signed_url: string | null;
      link_expires_at: string;
      admin_username: string;
      admin_password: string | null;
    };

/**
 * `up` (create: true) creates the sandbox if missing; `refresh` (create:
 * false) returns `{exists: false}` instead. Both deploy the PR head and
 * restart the app, mint a link on create or when the current one expires
 * within a day, and print the admin password on create.
 */
export async function up(
  ctx: SandboxContext,
  pr: number,
  { create }: { create: boolean },
): Promise<UpResult> {
  let inst = await findInstance(ctx, pr);
  if (inst === undefined) {
    if (!create) return { exists: false };
    inst = await createInstance(ctx, pr);
  }
  // `provisioned` is only set once a run has finished the whole first
  // deploy, so a retry after a failed first `up` still counts as a create
  // and hands out the password.
  const created = metadataString(inst, "provisioned") !== "true";
  const id = inst.id;

  await waitRunning(ctx, id);
  const sha = parseDeploySha(
    await runLong(ctx, id, deployScript(id, pr), DEPLOY_TIMEOUT_SECONDS),
  );
  await runLong(ctx, id, `"${START_SCRIPT_PATH}"`, START_TIMEOUT_SECONDS);
  await waitForApp(ctx, id);

  const currentExpiry = parseExpiry(inst.metadata?.link_expires_at);
  const link =
    created || currentExpiry < ctx.now() + LINK_RENEW_WITHIN_SECONDS
      ? await mintLink(ctx, id)
      : undefined;
  const password = created
    ? (await runScript(ctx, id, `. "${ENV_PATH}"; echo "$WTT_ADMIN_PASSWORD"`))
        .split("\n")[0]
        ?.trim() || null
    : null;

  // One final patch, right before printing: a link's expiry is only recorded
  // once nothing else can fail, so a lost link is minted again next time.
  await patchMetadata(ctx, id, {
    sha,
    provisioned: "true",
    ...(link && { link_expires_at: String(link.expiresAt) }),
  });

  return {
    instance: id,
    created,
    sha,
    signed_url: link?.url ?? null,
    link_expires_at: formatExpiry(link?.expiresAt ?? currentExpiry),
    admin_username: ADMIN_USERNAME,
    admin_password: password,
  };
}

/** Mints a fresh 7-day link. The old one keeps working until it expires. */
export async function link(
  ctx: SandboxContext,
  pr: number,
): Promise<{ signed_url: string; link_expires_at: string }> {
  const inst = await findInstance(ctx, pr);
  if (inst === undefined) throw new Error(`no sandbox for PR ${pr}`);
  const minted = await mintLink(ctx, inst.id);
  await patchMetadata(ctx, inst.id, {
    link_expires_at: String(minted.expiresAt),
  });
  return {
    signed_url: minted.url,
    link_expires_at: formatExpiry(minted.expiresAt),
  };
}

export type StatusResult =
  | { exists: false }
  | {
      exists: true;
      instance: string;
      status: string;
      sha: string | null;
      link_expires_at: string;
    };

export async function status(
  ctx: SandboxContext,
  pr: number,
): Promise<StatusResult> {
  const inst = await findInstance(ctx, pr);
  if (inst === undefined) return { exists: false };
  return {
    exists: true,
    instance: inst.id,
    status: inst.status,
    sha: metadataString(inst, "sha") ?? null,
    link_expires_at: formatExpiry(parseExpiry(inst.metadata?.link_expires_at)),
  };
}

export type DestroyResult =
  { deleted: false; reason: string } | { deleted: true; instances: string[] };

/** Deletes every sandbox instance for the PR, duplicates included. */
export async function destroy(
  ctx: SandboxContext,
  pr: number,
): Promise<DestroyResult> {
  const all = await listInstances(ctx, pr);
  if (all.length === 0) {
    return { deleted: false, reason: "no sandbox for this PR" };
  }
  const failures: string[] = [];
  for (const inst of all) {
    try {
      await ctx.client.api("DELETE", `/instances/${inst.id}`, z.unknown());
    } catch (err) {
      // 404: a concurrent run deleted it first, which is what we want.
      if (err instanceof Agent37Error && err.status === 404) continue;
      failures.push(err instanceof Error ? err.message : String(err));
    }
  }
  if (failures.length > 0) throw new Error(failures.join("\n"));
  return { deleted: true, instances: all.map((inst) => inst.id) };
}
