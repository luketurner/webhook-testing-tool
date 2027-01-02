import { describe, expect, test } from "bun:test";
import { Database } from "bun:sqlite";
import { db } from "@/db";
import { up } from "./1791000000000_add_module_name_to_handlers";

describe("migration: handler module names", () => {
  test("backfills module names from handler names, with suffixes on clashes", () => {
    const memory = new Database(":memory:", { strict: true });
    memory.run(`
      CREATE TABLE handlers (
        id TEXT, version_id TEXT, method TEXT, path TEXT, code TEXT,
        "order" INTEGER NOT NULL UNIQUE, name TEXT,
        PRIMARY KEY (id, version_id)
      ) WITHOUT ROWID;
    `);
    const insert = memory.query(
      `INSERT INTO handlers (id, version_id, name, "order") VALUES ($id, '1', $name, $order)`,
    );
    insert.run({ id: "a", name: "Auth helpers", order: 1 });
    insert.run({ id: "b", name: "auth  HELPERS!", order: 2 });
    insert.run({ id: "c", name: null, order: 3 });
    insert.run({ id: "d", name: "Auth helpers", order: 4 });

    up(memory);

    const rows = memory
      .query(`SELECT id, module_name FROM handlers ORDER BY "order"`)
      .all();
    expect(rows).toEqual([
      { id: "a", module_name: "auth-helpers" },
      { id: "b", module_name: "auth-helpers-2" },
      { id: "c", module_name: "handler" },
      { id: "d", module_name: "auth-helpers-3" },
    ]);
    expect(() =>
      memory.run(
        `INSERT INTO handlers (id, version_id, "order", module_name) VALUES ('e', '1', 5, 'handler')`,
      ),
    ).toThrow();
  });

  test("the app database has the unique module name index", () => {
    const indexes = db.query(`PRAGMA index_list(handlers);`).all() as {
      name: string;
      unique: number;
    }[];
    expect(
      indexes.find((i) => i.name === "idx_handlers_module_name"),
    ).toMatchObject({
      unique: 1,
    });
  });
});
