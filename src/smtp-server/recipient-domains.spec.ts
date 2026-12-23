import { describe, expect, test } from "bun:test";
import { isRecipientAccepted } from "./recipient-domains";

describe("isRecipientAccepted", () => {
  test("accepts everything without an allowlist", () => {
    expect(isRecipientAccepted("a@anything.test", [])).toBe(true);
    expect(isRecipientAccepted("postmaster", [])).toBe(true);
  });

  test("matches the whole domain, ignoring case", () => {
    const domains = ["mail.test", "Other.Test"];
    expect(isRecipientAccepted("a@MAIL.test", domains)).toBe(true);
    expect(isRecipientAccepted("a@other.test", domains)).toBe(true);
    expect(isRecipientAccepted("a@sub.mail.test", domains)).toBe(false);
    expect(isRecipientAccepted("a@notmail.test", domains)).toBe(false);
    expect(isRecipientAccepted("a@mail.test.evil.test", domains)).toBe(false);
  });

  test("uses the last @ and rejects addresses without a domain", () => {
    expect(isRecipientAccepted('"x@mail.test"@evil.test', ["mail.test"])).toBe(
      false,
    );
    expect(isRecipientAccepted("postmaster", ["mail.test"])).toBe(false);
  });

  test("treats both spellings of an internationalized domain as equal", () => {
    expect(isRecipientAccepted("a@bücher.test", ["xn--bcher-kva.test"])).toBe(
      true,
    );
    expect(isRecipientAccepted("a@xn--bcher-kva.test", ["bücher.test"])).toBe(
      true,
    );
  });
});
