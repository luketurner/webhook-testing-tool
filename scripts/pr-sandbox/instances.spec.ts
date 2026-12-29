import { describe, expect, test } from "bun:test";
import { FakeAgent37 } from "./fake-agent37";
import { listInstances, patchMetadata } from "./instances";

describe("listInstances", () => {
  test("keeps only this PR's sandboxes, oldest first", async () => {
    const fake = new FakeAgent37();
    const a = fake.addInstance(7);
    fake.addInstance(8);
    fake.addInstance(7, { metadata: { pr: "7" } }); // not a sandbox
    const b = fake.addInstance(7);
    const found = await listInstances(fake.context(), 7);
    expect(found.map((i) => i.id)).toEqual([a.id, b.id]);
  });

  test("ignores instances that are being deleted", async () => {
    const fake = new FakeAgent37();
    fake.addInstance(7, { status: "deleted" });
    const live = fake.addInstance(7);
    const found = await listInstances(fake.context(), 7);
    expect(found.map((i) => i.id)).toEqual([live.id]);
  });

  test("follows next_cursor", async () => {
    const fake = new FakeAgent37();
    fake.pageSize = 2;
    const ids = [1, 2, 3, 4, 5].map(() => fake.addInstance(7).id);
    const found = await listInstances(fake.context(), 7);
    expect(found.map((i) => i.id)).toEqual(ids);
    expect(fake.calls()).toEqual([
      "GET /instances",
      "GET /instances?cursor=2",
      "GET /instances?cursor=4",
    ]);
  });

  test("follows has_more with a page number", async () => {
    const fake = new FakeAgent37();
    fake.pageSize = 2;
    fake.pageStyle = "page";
    const ids = [1, 2, 3].map(() => fake.addInstance(7).id);
    const found = await listInstances(fake.context(), 7);
    expect(found.map((i) => i.id)).toEqual(ids);
  });

  test("fails when it can't tell how to page", async () => {
    const fake = new FakeAgent37();
    fake.pageSize = 1;
    fake.pageStyle = "broken";
    fake.addInstance(7);
    fake.addInstance(7);
    expect(listInstances(fake.context(), 7)).rejects.toThrow(
      "cannot page through GET /instances",
    );
  });
});

describe("patchMetadata", () => {
  test("sends only the changed keys, without reading the instance first", async () => {
    const fake = new FakeAgent37();
    const inst = fake.addInstance(7);
    await patchMetadata(fake.context(), inst.id, { sha: "abc" });
    expect(fake.calls()).toEqual([`PATCH /instances/${inst.id}`]);
    expect(fake.patches()).toEqual([{ metadata: { sha: "abc" } }]);
    expect(fake.instances.get(inst.id)?.metadata?.purpose).toBe("pr-sandbox");
  });
});
