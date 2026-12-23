import "@/server-only";

// AIDEV-NOTE: `raw` is deliberately the last column. It can be megabytes, and
// SQLite only walks a row's overflow pages up to the last column a query reads,
// so list queries (which never select it) stay cheap.
export const up = `
  CREATE TABLE emails (
    id TEXT PRIMARY KEY,
    received_timestamp INTEGER NOT NULL,
    archived_timestamp INTEGER,
    mail_from TEXT NOT NULL,
    rcpt_to TEXT NOT NULL,
    helo_name TEXT,
    client_ip TEXT NOT NULL,
    client_port INTEGER NOT NULL,
    tls INTEGER NOT NULL,
    tls_protocol TEXT,
    tls_cipher TEXT,
    size INTEGER NOT NULL,
    subject TEXT,
    header_from TEXT,
    header_to TEXT,
    header_date INTEGER,
    message_id TEXT,
    raw BLOB NOT NULL
  );

  CREATE INDEX idx_emails_received_timestamp ON emails(received_timestamp DESC);
`;

export const down = `
  DROP INDEX idx_emails_received_timestamp;
  DROP TABLE emails;
`;
