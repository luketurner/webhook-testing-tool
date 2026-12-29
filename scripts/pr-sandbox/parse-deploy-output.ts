/**
 * The deployed commit sha: the last line of the deploy output that is a full
 * 40-character sha. Tolerates CRLF line endings and other output around it.
 */
export function parseDeploySha(output: string): string {
  const shas = output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[0-9a-f]{40}$/.test(line));
  const sha = shas.at(-1);
  if (sha === undefined) throw new Error("deploy printed no commit sha");
  return sha;
}
