import "@/server-only";

export const up = `
  ALTER TABLE handlers ADD COLUMN mtls_ca TEXT;
`;

export const down = `
  ALTER TABLE handlers DROP COLUMN mtls_ca;
`;
