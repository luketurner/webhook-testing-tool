import { expect, test, describe } from "bun:test";
import { db } from "@/db";

describe("migration: encoded body columns", () => {
  test("adds nullable BLOB columns to the requests table", () => {
    const columns = db.query(`PRAGMA table_info(requests);`).all() as {
      name: string;
      type: string;
      notnull: number;
    }[];
    for (const name of ["request_body_encoded", "response_body_encoded"]) {
      expect(columns.find((c) => c.name === name)).toMatchObject({
        type: "BLOB",
        notnull: 0,
      });
    }
  });
});
