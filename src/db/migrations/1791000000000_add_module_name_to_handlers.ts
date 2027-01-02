import "@/server-only";
import type { Database } from "bun:sqlite";
import { toModuleName, uniqueModuleName } from "@/handlers/module-name";

// Handlers import each other as `@handlers/<module_name>`. Existing handlers
// get a module name from their display name, in execution order, with -2, -3…
// on clashes. Handlers with no method/path (module-only) need no schema change:
// both columns were always nullable.
export function up(db: Database) {
  db.run(`ALTER TABLE handlers ADD COLUMN module_name TEXT;`);
  const rows = db
    .query<{ id: string; version_id: string; name: string | null }, []>(
      `SELECT id, version_id, name FROM handlers ORDER BY "order" ASC;`,
    )
    .all();
  const taken = new Set<string>();
  const update = db.query(
    `UPDATE handlers SET module_name = $module_name WHERE id = $id AND version_id = $version_id;`,
  );
  for (const row of rows) {
    const moduleName = uniqueModuleName(toModuleName(row.name ?? ""), (n) =>
      taken.has(n),
    );
    taken.add(moduleName);
    update.run({
      module_name: moduleName,
      id: row.id,
      version_id: row.version_id,
    });
  }
  db.run(
    `CREATE UNIQUE INDEX idx_handlers_module_name ON handlers(module_name);`,
  );
}

export const down = `
  DROP INDEX idx_handlers_module_name;
  ALTER TABLE handlers DROP COLUMN module_name;
`;
