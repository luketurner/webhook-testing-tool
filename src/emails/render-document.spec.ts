import { describe, expect, test } from "bun:test";
import {
  buildEmailDocument,
  emailContentSecurityPolicy,
  EMAIL_SANDBOX,
} from "./render-document";

describe("emailContentSecurityPolicy", () => {
  test("allows no remote content by default", () => {
    const policy = emailContentSecurityPolicy(false);
    expect(policy).toContain("default-src 'none'");
    expect(policy).toContain("img-src data:;");
    expect(policy).not.toContain("http");
  });

  test("allows remote images, fonts and styles, but nothing else", () => {
    const policy = emailContentSecurityPolicy(true);
    const remote = policy
      .split("; ")
      .filter((directive) => directive.includes("https:"))
      .map((directive) => directive.split(" ")[0]);
    expect(remote).toEqual(["img-src", "font-src", "style-src"]);
    expect(policy).toContain("default-src 'none'");
  });
});

describe("buildEmailDocument", () => {
  test("puts the policy before any of the email's markup", () => {
    const html = `<html><head><meta http-equiv="Content-Security-Policy" content="default-src *"></head></html>`;
    const doc = buildEmailDocument(html, { allowRemote: false });
    expect(doc.indexOf("default-src 'none'")).toBeLessThan(doc.indexOf(html));
    expect(doc).toEndWith(html);
  });
});

test("the sandbox grants no scripts, forms or same-origin access", () => {
  const tokens = EMAIL_SANDBOX.split(" ");
  expect(tokens).not.toContain("allow-scripts");
  expect(tokens).not.toContain("allow-forms");
  expect(tokens).not.toContain("allow-same-origin");
  expect(tokens).not.toContain("allow-top-navigation");
});
