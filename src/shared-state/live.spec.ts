import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { sleep } from "bun";
import { acquireSharedState, type SharedStateLease } from "./live";
import { getSharedState, updateSharedState } from "./model";

describe("live shared state", () => {
  let leases: SharedStateLease[];

  beforeEach(() => {
    leases = [];
  });

  // A lease left behind would leak its object into other tests
  afterEach(() => leases.forEach((lease) => lease.release()));

  const acquire = () => {
    const lease = acquireSharedState();
    leases.push(lease);
    return lease;
  };

  test("gives overlapping users the same object", () => {
    updateSharedState({ count: 1 });
    const a = acquire();
    const b = acquire();
    expect(b.data).toBe(a.data);

    a.data.count++;
    b.data.count++;
    a.release();
    b.release();
    expect(getSharedState().data).toEqual({ count: 3 });
  });

  test("reloads the object once nothing is using it", () => {
    const a = acquire();
    const first = a.data;
    a.data.date = new Date(0);
    a.release();

    updateSharedState({ ...getSharedState().data, other: true });
    const b = acquire();
    expect(b.data).not.toBe(first);
    expect(b.data).toEqual({ date: "1970-01-01T00:00:00.000Z", other: true });
  });

  test("releasing twice doesn't drop the object for other users", () => {
    const a = acquire();
    const b = acquire();
    a.release();
    a.release();
    expect(acquire().data).toBe(b.data);
  });

  test("saves on request, while still in use", () => {
    const a = acquire();
    a.data.saved = true;
    expect(getSharedState().data).toEqual({});
    expect(a.save()).toEqual([]);
    expect(getSharedState().data).toEqual({ saved: true });
  });

  test("saves every second while in use", async () => {
    const a = acquire();
    a.data.progress = 50;
    await sleep(1200);
    expect(getSharedState().data).toEqual({ progress: 50 });
  });

  test("doesn't write if nothing changed", () => {
    updateSharedState({ value: "old" });
    const a = acquire();
    // Stands in for any write that the save would overwrite
    updateSharedState({ value: "new" });
    a.save();
    a.release();
    expect(getSharedState().data).toEqual({ value: "new" });
  });

  test("saves removed keys", () => {
    updateSharedState({ a: 1, b: 2 });
    const lease = acquire();
    delete lease.data.a;
    lease.release();
    expect(getSharedState().data).toEqual({ b: 2 });
  });

  test("a value that isn't JSON keeps its last saved value and doesn't block other keys", () => {
    updateSharedState({ big: 1 });
    const lease = acquire();
    const circular: Record<string, unknown> = {};
    circular.self = circular;
    lease.data.big = 1n;
    lease.data.circular = circular;
    lease.data.other = "saved";

    expect(lease.save()).toEqual(["big", "circular"]);
    expect(getSharedState().data).toEqual({ big: 1, other: "saved" });

    lease.data.big = 2;
    delete lease.data.circular;
    expect(lease.save()).toEqual([]);
    expect(getSharedState().data).toEqual({ big: 2, other: "saved" });
  });
});
