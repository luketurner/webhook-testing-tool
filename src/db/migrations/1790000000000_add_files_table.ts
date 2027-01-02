import "@/server-only";

// The handler file system (src/files). Folders are rows too, so empty folders
// exist; the root "/" is implicit. `parent` is the containing folder's path
// ("/" for top-level entries), indexed for listing one folder.
// AIDEV-NOTE: `content` is deliberately the last column, so listing queries
// (which never select it) don't walk its overflow pages.
export const up = `
  CREATE TABLE files (
    path TEXT PRIMARY KEY,
    parent TEXT NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('file', 'folder')),
    content_type TEXT,
    size INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    content BLOB
  );

  CREATE INDEX idx_files_parent ON files(parent);
`;

export const down = `
  DROP INDEX idx_files_parent;
  DROP TABLE files;
`;
