import { describe, expect, test } from "bun:test";
import { db } from "@/db";

describe("migration: files table", () => {
  test("creates the files table with content as the last column", () => {
    const columns = db.query(`PRAGMA table_info(files);`).all() as {
      name: string;
      pk: number;
    }[];
    expect(columns.map((c) => c.name)).toEqual([
      "path",
      "parent",
      "kind",
      "content_type",
      "size",
      "created_at",
      "updated_at",
      "content",
    ]);
    expect(columns.find((c) => c.pk === 1)?.name).toBe("path");
  });

  test("indexes the parent column", () => {
    const indexes = db.query(`PRAGMA index_list(files);`).all() as {
      name: string;
    }[];
    expect(indexes.map((i) => i.name)).toContain("idx_files_parent");
  });

  test("only allows the file and folder kinds", () => {
    expect(() =>
      db.run(
        `INSERT INTO files (path, parent, kind, created_at, updated_at) VALUES ('/x', '/', 'link', 0, 0)`,
      ),
    ).toThrow();
  });
});
