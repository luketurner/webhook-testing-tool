import { describe, expect, test } from "bun:test";
import { SECTIONS, sectionForPath } from "./sections";

describe("SECTIONS", () => {
  test("every section has its own route", () => {
    const routes = SECTIONS.map((section) => section.route);
    expect(routes).toEqual([
      "/requests",
      "/handlers",
      "/tcp-connections",
      "/tcp-handler",
      "/emails",
      "/files",
    ]);
  });

  test("each section's route selects that section", () => {
    for (const section of SECTIONS) {
      expect(sectionForPath(section.route)).toBe(section.id);
    }
  });
});

describe("sectionForPath", () => {
  test("maps detail and create pages to their section", () => {
    expect(sectionForPath("/requests/abc")).toBe("requests");
    expect(sectionForPath("/requests/new")).toBe("requests");
    expect(sectionForPath("/handlers/abc")).toBe("handlers");
    expect(sectionForPath("/handlers/new")).toBe("handlers");
    expect(sectionForPath("/tcp-connections/abc")).toBe("tcp-connections");
    expect(sectionForPath("/emails/abc")).toBe("emails");
  });

  test("shows the Requests list on the overview", () => {
    expect(sectionForPath("/")).toBe("requests");
  });

  test("returns null for pages outside any section", () => {
    expect(sectionForPath("/user-management")).toBeNull();
  });
});
