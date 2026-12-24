import "@/server-only";

export const up = `
  ALTER TABLE requests ADD COLUMN parent_request_id TEXT
    REFERENCES requests(id) ON DELETE SET NULL;

  CREATE INDEX idx_requests_parent_request_id ON requests(parent_request_id);
`;

export const down = `
  DROP INDEX idx_requests_parent_request_id;
  ALTER TABLE requests DROP COLUMN parent_request_id;
`;
