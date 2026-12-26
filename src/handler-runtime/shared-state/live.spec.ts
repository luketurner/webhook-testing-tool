import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { sleep } from "bun";
import { db } from "@/db";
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

  /** Makes every write to the shared state fail while `fn` runs. */
  const withFailingWrites = (fn: () => void) => {
    const log = spyOn(console, "error").mockImplementation(() => {});
    db.run(`
      CREATE TRIGGER fail_shared_state_writes BEFORE UPDATE ON shared_state
      BEGIN SELECT RAISE(ABORT, 'write blocked'); END
    `);
    try {
      fn();
      expect(log).toHaveBeenCalled();
    } finally {
      db.run("DROP TRIGGER fail_shared_state_writes");
      log.mockRestore();
    }
  };

  test("keeps the object until a failed write succeeds", async () => {
    updateSharedState({ count: 1 });
    const a = acquire();
    const first = a.data;
    a.data.count = 2;
    withFailingWrites(() => a.release());
    expect(getSharedState().data).toEqual({ count: 1 });

    await sleep(1200);
    expect(getSharedState().data).toEqual({ count: 2 });

    // Dropped, so it's reloaded and the old object is no longer saved
    updateSharedState({ count: 3 });
    first.count = 99;
    await sleep(1200);
    expect(getSharedState().data).toEqual({ count: 3 });
    expect(acquire().data).toEqual({ count: 3 });
  });

  test("a new user gets the object that still has to be written", async () => {
    const a = acquire();
    a.data.first = true;
    withFailingWrites(() => a.release());

    const b = acquire();
    expect(b.data).toBe(a.data);
    // The timer's save succeeds, but the object is in use again
    await sleep(1200);
    expect(getSharedState().data).toEqual({ first: true });
    expect(acquire().data).toBe(b.data);
  });

  test("a value that isn't JSON doesn't keep the object alive", () => {
    const a = acquire();
    a.data.big = 1n;
    a.release();
    const b = acquire();
    expect(b.data).not.toBe(a.data);
    expect(b.data).toEqual({});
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
