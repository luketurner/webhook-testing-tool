import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { appEvents, type EmailEvent } from "@/db/events";
import { timestampSchema } from "@/util/datetime";
import { randomUUID } from "@/util/uuid";
import {
  archiveEmail,
  bulkArchiveEmails,
  bulkDeleteEmails,
  clearEmails,
  createEmail,
  deleteEmail,
  getAllEmails,
  getEmail,
  getEmailRaw,
  unarchiveEmail,
} from "./model";
import { insertEmail, makeEmail, MULTIPART_EMAIL } from "./test-fixtures";

let events: EmailEvent[] = [];
const record = (event: EmailEvent) => events.push(event);

beforeEach(() => {
  events = [];
  appEvents.on("email", record);
});
afterEach(() => {
  appEvents.off("email", record);
});

describe("emails model", () => {
  test("stores an email and its raw bytes", () => {
    const email = makeEmail({ rcpt_to: ["a@x.test", "b@x.test"], tls: true });
    const raw = Buffer.from([0, 255, 13, 10]);
    expect(createEmail(email, raw)).toEqual(email);
    expect(getEmail(email.id)).toEqual(email);
    expect(getEmailRaw(email.id)).toEqual(raw);
    expect(events).toEqual([{ action: "created", id: email.id }]);
  });

  test("returns null for an unknown id", () => {
    expect(getEmail(randomUUID())).toBeNull();
    expect(getEmailRaw(randomUUID())).toBeNull();
    expect(archiveEmail(randomUUID())).toBeNull();
    expect(unarchiveEmail(randomUUID())).toBeNull();
    deleteEmail(randomUUID());
    expect(events).toEqual([]);
  });

  test("lists newest first, without raw bytes or archived emails", () => {
    const at = (t: number) => ({
      received_timestamp: timestampSchema.parse(t),
    });
    const older = insertEmail(at(1000));
    const newer = insertEmail(at(2000));
    const archived = insertEmail(at(3000));
    archiveEmail(archived.id);

    expect(getAllEmails().map((e) => e.id)).toEqual([newer.id, older.id]);
    expect(getAllEmails(true).map((e) => e.id)).toEqual([
      archived.id,
      newer.id,
      older.id,
    ]);
    expect(getAllEmails()[0]).not.toHaveProperty("raw");
  });

  test("archives, unarchives and deletes", () => {
    const { id } = insertEmail();
    expect(archiveEmail(id)?.archived_timestamp).toBeNumber();
    expect(getEmailRaw(id)).toEqual(MULTIPART_EMAIL);
    expect(unarchiveEmail(id)?.archived_timestamp).toBeNull();
    deleteEmail(id);
    expect(getEmail(id)).toBeNull();
    expect(events.map((e) => e.action)).toEqual([
      "created",
      "archived",
      "unarchived",
      "deleted",
    ]);
  });

  test("bulk operations take ids, or default to all unarchived emails", () => {
    const [a, b, c] = [insertEmail(), insertEmail(), insertEmail()];
    events = [];

    expect(bulkArchiveEmails([a.id])).toBe(1);
    expect(getAllEmails()).toHaveLength(2);
    expect(bulkDeleteEmails([b.id])).toBe(1);
    expect(clearEmails()).toBe(1);
    expect(getEmail(c.id)).toBeNull();
    expect(getAllEmails(true).map((e) => e.id)).toEqual([a.id]);
    expect(bulkArchiveEmails()).toBe(0);
    expect(events).toEqual([
      { action: "archived", id: null },
      { action: "deleted", id: null },
      { action: "deleted", id: null },
    ]);
  });
});
