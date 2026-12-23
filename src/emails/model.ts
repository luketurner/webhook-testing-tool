import "@/server-only";

import type { SQLQueryBindings } from "bun:sqlite";
import { db } from "@/db";
import { broadcastEvent } from "@/db/events";
import { now } from "@/util/datetime";
import {
  keysForInsertFields,
  keysForInsertValues,
  keysForSelect,
} from "@/util/sql";
import { emailSchema, type Email, type EmailId } from "./schema";

const tableName = "emails";
const columns = keysForSelect(emailSchema);

export function getEmail(id: EmailId): Email | null {
  const result = db
    .query(`select ${columns} from "${tableName}" where id = $id;`)
    .get({ id });
  return result ? emailSchema.parse(result) : null;
}

/** The message exactly as it was received. */
export function getEmailRaw(id: EmailId): Buffer<ArrayBuffer> | null {
  const result = db
    .query<{ raw: Uint8Array }, { id: string }>(
      `select raw from "${tableName}" where id = $id;`,
    )
    .get({ id });
  return result ? Buffer.from(result.raw) : null;
}

export function getAllEmails(includeArchived = false): Email[] {
  const filter = includeArchived ? "" : "where archived_timestamp is null";
  return db
    .query(
      `select ${columns} from "${tableName}" ${filter} order by received_timestamp desc;`,
    )
    .all()
    .map((v) => emailSchema.parse(v));
}

function emailToSql(email: Email): Record<string, SQLQueryBindings> {
  return { ...email, rcpt_to: JSON.stringify(email.rcpt_to) };
}

export function createEmail(email: Email, raw: Uint8Array): Email {
  const created = emailSchema.parse(
    db
      .query(
        `insert into "${tableName}" (${keysForInsertFields(
          emailSchema,
          email,
        )}, "raw") values (${keysForInsertValues(
          emailSchema,
          email,
        )}, $raw) returning ${columns};`,
      )
      .get({ ...emailToSql(email), raw }),
  );
  broadcastEvent("email", { action: "created", id: created.id });
  return created;
}

function setArchivedTimestamp(
  id: EmailId,
  archived_timestamp: Email["archived_timestamp"],
): Email | null {
  const result = db
    .query(
      `update "${tableName}" set archived_timestamp = $archived_timestamp where id = $id returning ${columns};`,
    )
    .get({ id, archived_timestamp });
  return result ? emailSchema.parse(result) : null;
}

export function archiveEmail(id: EmailId): Email | null {
  const email = setArchivedTimestamp(id, now());
  if (email) broadcastEvent("email", { action: "archived", id });
  return email;
}

export function unarchiveEmail(id: EmailId): Email | null {
  const email = setArchivedTimestamp(id, null);
  if (email) broadcastEvent("email", { action: "unarchived", id });
  return email;
}

export function deleteEmail(id: EmailId): void {
  const { changes } = db
    .query(`delete from "${tableName}" where id = $id;`)
    .run({ id });
  if (changes > 0) broadcastEvent("email", { action: "deleted", id });
}

/** Deletes the given emails, or every unarchived email if no ids are given. */
export function bulkDeleteEmails(ids: EmailId[] = []): number {
  const { changes } =
    ids.length > 0
      ? db.run(
          `delete from "${tableName}" where id in (${ids.map(() => "?").join(",")})`,
          ids,
        )
      : db.run(`delete from "${tableName}" where archived_timestamp is null`);
  if (changes > 0) broadcastEvent("email", { action: "deleted", id: null });
  return changes;
}

/** Archives the given emails, or every unarchived email if no ids are given. */
export function bulkArchiveEmails(ids: EmailId[] = []): number {
  const { changes } =
    ids.length > 0
      ? db.run(
          `update "${tableName}" set archived_timestamp = ? where id in (${ids.map(() => "?").join(",")})`,
          [now(), ...ids],
        )
      : db.run(
          `update "${tableName}" set archived_timestamp = ? where archived_timestamp is null`,
          [now()],
        );
  if (changes > 0) broadcastEvent("email", { action: "archived", id: null });
  return changes;
}

export function clearEmails(): number {
  return bulkDeleteEmails();
}
