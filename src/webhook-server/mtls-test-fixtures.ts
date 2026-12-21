import "@/server-only";
import { $ } from "bun";
import { mkdtemp, readFile, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";

// AIDEV-NOTE: Test-only. Generates a throwaway PKI with openssl (EC keys, so
// it's fast) once per test process.

export interface KeyPair {
  cert: string;
  key: string;
}

export interface MtlsTestFixtures {
  /** Root CA that signs `client` and `intermediate`. */
  ca: KeyPair;
  /** Intermediate CA (signed by `ca`) that signs `chainedClient`. */
  intermediate: KeyPair;
  /** Leaf signed directly by `ca`. SAN DNS:client.example. */
  client: KeyPair;
  /** Leaf signed by `intermediate`. */
  chainedClient: KeyPair;
  /** Self-signed leaf. */
  selfSigned: KeyPair;
  /** An unrelated CA that signed nothing above. */
  otherCa: KeyPair;
  /** Server certificate for test listeners (CN=localhost). */
  server: KeyPair;
}

let fixtures: Promise<MtlsTestFixtures> | undefined;

export function getMtlsTestFixtures(): Promise<MtlsTestFixtures> {
  fixtures ??= generate();
  return fixtures;
}

async function generate(): Promise<MtlsTestFixtures> {
  const dir = await mkdtemp(join(tmpdir(), "wtt-mtls-"));
  const p = (name: string) => join(dir, name);
  const ecKey = (name: string) =>
    $`openssl ecparam -name prime256v1 -genkey -noout -out ${p(`${name}.key`)}`.quiet();

  const selfSignedCa = async (name: string, cn: string) => {
    await ecKey(name);
    await $`openssl req -x509 -new -key ${p(`${name}.key`)} -out ${p(`${name}.pem`)} -days 3650 -subj ${`/CN=${cn}`} -addext basicConstraints=critical,CA:TRUE -addext keyUsage=critical,keyCertSign,cRLSign`.quiet();
  };

  const signed = async (
    name: string,
    cn: string,
    issuer: string,
    extensions: string,
  ) => {
    await ecKey(name);
    await $`openssl req -new -key ${p(`${name}.key`)} -out ${p(`${name}.csr`)} -subj ${`/CN=${cn}`}`.quiet();
    await writeFile(p(`${name}.ext`), extensions);
    await $`openssl x509 -req -in ${p(`${name}.csr`)} -CA ${p(`${issuer}.pem`)} -CAkey ${p(`${issuer}.key`)} -CAcreateserial -out ${p(`${name}.pem`)} -days 3650 -extfile ${p(`${name}.ext`)}`.quiet();
  };

  await selfSignedCa("ca", "WTT Test CA");
  await selfSignedCa("other-ca", "Other CA");
  await signed(
    "intermediate",
    "WTT Test Intermediate",
    "ca",
    "basicConstraints=critical,CA:TRUE\nkeyUsage=critical,keyCertSign,cRLSign\n",
  );
  const leafExt =
    "basicConstraints=CA:FALSE\nextendedKeyUsage=clientAuth\nsubjectAltName=DNS:client.example\n";
  await signed("client", "good-client", "ca", leafExt);
  await signed("chained-client", "chained-client", "intermediate", leafExt);
  await signed(
    "server",
    "localhost",
    "ca",
    "subjectAltName=DNS:localhost,IP:127.0.0.1\n",
  );
  await ecKey("self");
  await $`openssl req -x509 -new -key ${p("self.key")} -out ${p("self.pem")} -days 3650 -subj /CN=self-signed-client`.quiet();

  const read = async (name: string): Promise<KeyPair> => ({
    cert: await readFile(p(`${name}.pem`), "utf8"),
    key: await readFile(p(`${name}.key`), "utf8"),
  });

  return {
    ca: await read("ca"),
    intermediate: await read("intermediate"),
    client: await read("client"),
    chainedClient: await read("chained-client"),
    selfSigned: await read("self"),
    otherCa: await read("other-ca"),
    server: await read("server"),
  };
}
