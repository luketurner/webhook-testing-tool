import { describe, expect, test } from "bun:test";
import { FakeAgent37, type FakeInstance } from "./fake-agent37";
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

  test.each([
    ["created, epoch seconds", "created", [2_000, 1_000]],
    ["created_at, epoch seconds", "created_at", [2_000, 1_000]],
    [
      "created_at, ISO strings",
      "created_at",
      ["2027-01-02T00:00:00Z", "2027-01-01T00:00:00Z"],
    ],
  ] as const)("sorts oldest first on %s", async (_, field, [newer, older]) => {
    const fake = new FakeAgent37();
    // The newer one has the smaller id, so the id tie-break can't pass this.
    const a = fake.addInstance(7, { created: undefined, [field]: newer });
    const b = fake.addInstance(7, { created: undefined, [field]: older });
    const found = await listInstances(fake.context(), 7);
    expect(found.map((i) => i.id)).toEqual([b.id, a.id]);
  });

  test("compares created and created_at in the same unit", async () => {
    const fake = new FakeAgent37();
    const a = fake.addInstance(7, { created: 1_800_000_000 });
    const b = fake.addInstance(7, {
      created: undefined,
      created_at: "2020-01-01T00:00:00Z",
    });
    const found = await listInstances(fake.context(), 7);
    expect(found.map((i) => i.id)).toEqual([b.id, a.id]);
  });

  test("ignores unrelated instances of an odd shape", async () => {
    const fake = new FakeAgent37();
    const ours = fake.addInstance(7);
    fake.instances.set("odd", {
      id: "Not-A-Valid_ID",
      status: 5,
      metadata: "text",
    } as unknown as FakeInstance);
    fake.addInstance(8, { id: "also-odd" });
    const found = await listInstances(fake.context(), 7);
    expect(found.map((i) => i.id)).toEqual([ours.id]);
  });

  test("rejects this PR's sandbox with an id unsafe for a shell", async () => {
    const fake = new FakeAgent37();
    fake.addInstance(7, { id: "x;reboot" });
    await expect(listInstances(fake.context(), 7)).rejects.toThrow();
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
    await expect(listInstances(fake.context(), 7)).rejects.toThrow(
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
