import { describe, expect, test } from "bun:test";
import { destroy, link, status, up } from "./commands";
import { FakeAgent37 } from "./fake-agent37";

const SHA = "a".repeat(40);

describe("up", () => {
  test("creates, deploys and hands out the link and password", async () => {
    const fake = new FakeAgent37();
    const res = await up(fake.context(), 7, { create: true });
    const [inst] = fake.instances.values();
    expect(res).toEqual({
      instance: inst!.id,
      created: true,
      sha: SHA,
      signed_url: `https://${inst!.id}-3001.agent37.app/?a37_token=tok`,
      link_expires_at: "2033-05-18T03:33:20Z",
      webhook_url: `https://${inst!.id}-3000.agent37.app/?a37_token=tok`,
      webhook_link_expires_at: "2033-05-18T03:33:20Z",
      admin_username: "admin@example.com",
      admin_password: "s3cret",
    });
    expect(inst!.metadata).toMatchObject({
      sha: SHA,
      provisioned: "true",
      link_expires_at: "2000000000",
      webhook_link_expires_at: "2000000000",
    });
  });

  test("records the link expiry only in the single final patch", async () => {
    const fake = new FakeAgent37();
    await up(fake.context(), 7, { create: true });
    expect(fake.patches()).toEqual([
      {
        metadata: {
          sha: SHA,
          provisioned: "true",
          link_expires_at: "2000000000",
          webhook_link_expires_at: "2000000000",
        },
      },
    ]);
  });

  test("a failure after minting records no expiry, so the next run mints again", async () => {
    const fake = new FakeAgent37();
    fake.addInstance(7, { status: "running" });
    // Reading the password (the step after minting) fails.
    const ctx = fake.context();
    const realExec = ctx.client.exec;
    let minted = false;
    ctx.client.exec = async (id, req) => {
      if (minted) throw new Error("exec broke");
      return realExec(id, req);
    };
    const realApi = ctx.client.api;
    ctx.client.api = (method, path, schema, body, retry) => {
      if (path.endsWith("/signed-url")) minted = true;
      return realApi(method, path, schema, body, retry);
    };
    await expect(up(ctx, 7, { create: true })).rejects.toThrow("exec broke");
    expect(fake.patches()).toEqual([]);
    const [inst] = fake.instances.values();
    expect(inst!.metadata?.link_expires_at).toBeUndefined();
    expect(inst!.metadata?.webhook_link_expires_at).toBeUndefined();
  });

  test("keeps the oldest when a concurrent run created a duplicate", async () => {
    const fake = new FakeAgent37();
    fake.extraCreates = 1;
    const res = await up(fake.context(), 7, { create: true });
    expect(fake.instances.size).toBe(1);
    const [kept] = fake.instances.values();
    expect(res).toMatchObject({ instance: kept!.id, created: true });
    expect(kept!.id).toBe("inst000000");
  });

  test("redeploys an existing sandbox without a new link or password", async () => {
    const fake = new FakeAgent37();
    const inst = fake.addInstance(7, {
      metadata: {
        purpose: "pr-sandbox",
        pr: "7",
        provisioned: "true",
        link_expires_at: "1900000000",
        webhook_link_expires_at: "1900000500",
      },
    });
    const res = await up(fake.context(), 7, { create: false });
    expect(res).toEqual({
      instance: inst.id,
      created: false,
      sha: SHA,
      signed_url: null,
      link_expires_at: "2030-03-17T17:46:40Z",
      webhook_url: null,
      webhook_link_expires_at: "2030-03-17T17:55:00Z",
      admin_username: "admin@example.com",
      admin_password: null,
    });
    expect(fake.patches()).toEqual([
      { metadata: { sha: SHA, provisioned: "true" } },
    ]);
    expect(fake.calls()).not.toContain("POST /instances");
  });

  test("mints a new link when the current one expires within a day", async () => {
    const fake = new FakeAgent37();
    fake.addInstance(7, {
      metadata: {
        purpose: "pr-sandbox",
        pr: "7",
        provisioned: "true",
        link_expires_at: "1800000100",
      },
    });
    const res = await up(fake.context(), 7, { create: false });
    expect(res).toMatchObject({ created: false, admin_password: null });
    expect(res).toHaveProperty("signed_url");
    expect((res as { signed_url: string }).signed_url).toContain("a37_token");
  });

  test("mints only the webhook link for a sandbox that has none yet", async () => {
    const fake = new FakeAgent37();
    const inst = fake.addInstance(7, {
      metadata: {
        purpose: "pr-sandbox",
        pr: "7",
        provisioned: "true",
        link_expires_at: "1900000000",
      },
    });
    const res = await up(fake.context(), 7, { create: false });
    expect(res).toMatchObject({
      signed_url: null,
      webhook_url: `https://${inst.id}-3000.agent37.app/?a37_token=tok`,
      webhook_link_expires_at: "2033-05-18T03:33:20Z",
    });
    expect(fake.patches()).toEqual([
      {
        metadata: {
          sha: SHA,
          provisioned: "true",
          webhook_link_expires_at: "2000000000",
        },
      },
    ]);
  });

  test("refresh never creates", async () => {
    const fake = new FakeAgent37();
    expect(await up(fake.context(), 7, { create: false })).toEqual({
      exists: false,
    });
    expect(fake.calls()).toEqual(["GET /instances"]);
  });

  test("starts a sleeping instance before deploying", async () => {
    const fake = new FakeAgent37();
    const inst = fake.addInstance(7, { status: "sleeping" });
    await up(fake.context(), 7, { create: false });
    expect(fake.calls()).toContain(`POST /instances/${inst.id}/start`);
  });

  test("fails loudly when the deploy prints no sha", async () => {
    const fake = new FakeAgent37();
    fake.addInstance(7);
    fake.deployOutput = "done\r\n";
    await expect(up(fake.context(), 7, { create: false })).rejects.toThrow(
      "deploy printed no commit sha",
    );
  });

  test("fails with the end of the output when the deploy exits non-zero", async () => {
    const fake = new FakeAgent37();
    fake.addInstance(7);
    fake.deployOutput = "error: lockfile had changes\n";
    fake.backgroundExitCode = 1;
    await expect(up(fake.context(), 7, { create: false })).rejects.toThrow(
      /exited with 1\nerror: lockfile had changes/,
    );
  });
});

describe("link", () => {
  test("mints both links and records their expiries", async () => {
    const fake = new FakeAgent37();
    const inst = fake.addInstance(7);
    expect(await link(fake.context(), 7)).toEqual({
      signed_url: `https://${inst.id}-3001.agent37.app/?a37_token=tok`,
      link_expires_at: "2033-05-18T03:33:20Z",
      webhook_url: `https://${inst.id}-3000.agent37.app/?a37_token=tok`,
      webhook_link_expires_at: "2033-05-18T03:33:20Z",
    });
    expect(fake.patches()).toEqual([
      {
        metadata: {
          link_expires_at: "2000000000",
          webhook_link_expires_at: "2000000000",
        },
      },
    ]);
  });

  test("fails without a sandbox", async () => {
    await expect(link(new FakeAgent37().context(), 7)).rejects.toThrow(
      "no sandbox for PR 7",
    );
  });
});

describe("status", () => {
  test("shows the instance and what it runs", async () => {
    const fake = new FakeAgent37();
    const inst = fake.addInstance(7, {
      status: "sleeping",
      metadata: { purpose: "pr-sandbox", pr: "7", sha: SHA },
    });
    expect(await status(fake.context(), 7)).toEqual({
      exists: true,
      instance: inst.id,
      status: "sleeping",
      sha: SHA,
      link_expires_at: "1970-01-01T00:00:00Z",
      webhook_link_expires_at: "1970-01-01T00:00:00Z",
    });
  });

  test("says when there is none", async () => {
    expect(await status(new FakeAgent37().context(), 7)).toEqual({
      exists: false,
    });
  });
});

describe("destroy", () => {
  test("deletes every duplicate", async () => {
    const fake = new FakeAgent37();
    const a = fake.addInstance(7);
    const b = fake.addInstance(7);
    const other = fake.addInstance(8);
    expect(await destroy(fake.context(), 7)).toEqual({
      deleted: true,
      instances: [a.id, b.id],
    });
    expect([...fake.instances.keys()]).toEqual([other.id]);
  });

  test("tolerates an instance a concurrent run already deleted", async () => {
    const fake = new FakeAgent37();
    const a = fake.addInstance(7);
    fake.addInstance(7);
    fake.failures.push({
      match: new RegExp(`^/instances/${a.id}$`),
      status: 404,
      body: '{"error":{"code":"not_found"}}',
      times: 1,
    });
    expect(await destroy(fake.context(), 7)).toMatchObject({ deleted: true });
    expect(fake.instances.size).toBe(1); // only the fake's injected 404 kept it
  });

  test("says when there is nothing to delete", async () => {
    expect(await destroy(new FakeAgent37().context(), 7)).toEqual({
      deleted: false,
      reason: "no sandbox for this PR",
    });
  });
});
