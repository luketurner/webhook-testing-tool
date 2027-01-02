import { describe, expect, test } from "bun:test";
import { randomUUID } from "@/util/uuid";
import { firstEntityRoute } from "./first-entity-route";

describe("firstEntityRoute", () => {
  test("opens the first item in list order", () => {
    const first = randomUUID();
    const second = randomUUID();
    expect(firstEntityRoute("/handlers", [{ id: first }, { id: second }])).toBe(
      `/handlers/${first}`,
    );
  });

  test("returns null for an empty list", () => {
    expect(firstEntityRoute("/requests", [])).toBeNull();
  });

  test("skips archived items when the list hides them", () => {
    const archived = randomUUID();
    const active = randomUUID();
    const items = [
      { id: archived, archived_timestamp: 1700000000000 },
      { id: active, archived_timestamp: null },
    ];
    expect(firstEntityRoute("/emails", items)).toBe(`/emails/${active}`);
    expect(firstEntityRoute("/emails", items, { showArchived: true })).toBe(
      `/emails/${archived}`,
    );
  });

  test("returns null when every item is archived and hidden", () => {
    const items = [{ id: randomUUID(), archived_timestamp: 1700000000000 }];
    expect(firstEntityRoute("/tcp-connections", items)).toBeNull();
  });
});
