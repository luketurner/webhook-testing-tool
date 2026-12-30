import "@/server-only";

// The bodies as sent, kept only when a Content-Encoding was undone to get
// request_body / response_body.
export const up = `
  ALTER TABLE requests ADD COLUMN request_body_encoded BLOB;
  ALTER TABLE requests ADD COLUMN response_body_encoded BLOB;
`;

export const down = `
  ALTER TABLE requests DROP COLUMN request_body_encoded;
  ALTER TABLE requests DROP COLUMN response_body_encoded;
`;
