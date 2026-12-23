import { describe, expect, test } from "bun:test";
import { emailSchema } from "./schema";
import { makeEmail } from "./test-fixtures";

describe("emailSchema", () => {
  test("accepts a valid email", () => {
    const email = makeEmail();
    expect(emailSchema.parse(email)).toEqual(email);
  });

  test("converts SQLite's representation of recipients and booleans", () => {
    const row = { ...makeEmail(), rcpt_to: '["a@b.test"]', tls: 1 };
    expect(emailSchema.parse(row)).toMatchObject({
      rcpt_to: ["a@b.test"],
      tls: true,
    });
    expect(emailSchema.parse({ ...row, tls: 0 }).tls).toBe(false);
  });

  test("accepts an empty sender, as used by bounces", () => {
    expect(emailSchema.parse(makeEmail({ mail_from: "" })).mail_from).toBe("");
  });

  test("rejects an invalid id or recipients", () => {
    expect(() => emailSchema.parse({ ...makeEmail(), id: "x" })).toThrow();
    expect(() =>
      emailSchema.parse({ ...makeEmail(), rcpt_to: "{}" }),
    ).toThrow();
  });
});
