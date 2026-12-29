/**
 * The bash scripts that run on the instance. They stay bash because a fresh
 * instance has no Bun until the first deploy installs it.
 *
 * Secrets are generated on the instance on first deploy and never leave it,
 * except the admin password, which `up` prints for the private thread. Every
 * path is absolute (under INSTANCE_HOME), so the scripts don't depend on the
 * `$HOME` or user a boot hook runs with.
 */
import { DASHBOARD_PORT, INSTANCE_HOME, REPO } from "./config";

const H = INSTANCE_HOME;
export const START_SCRIPT_PATH = `${H}/.wtt/start.sh`;
export const ENV_PATH = `${H}/.wtt/env`;
export const LOG_PATH = `${H}/wtt.log`;
export const BOOT_HOOK_PATH = `${H}/.agent37/hooks/post-restart.sh`;

/** Marks the boot hook line this tool owns, so a redeploy can replace it. */
const HOOK_MARK = "# pr-sandbox";

/** Restarts the app; installed as START_SCRIPT_PATH and run from the boot hook. */
export const startScript = () => `#!/usr/bin/env bash
export HOME=${H}
exec 9>"${H}/.wtt/deploy.lock"
flock -w 300 9 || exit 1
# Wait for the old server to release its ports; force it after 10 seconds.
pkill -f '^bun src/server.ts' 2>/dev/null || true
for i in $(seq 1 30); do
  pgrep -f '^bun src/server.ts' >/dev/null || break
  [ "$i" -lt 20 ] || pkill -9 -f '^bun src/server.ts' 2>/dev/null || true
  sleep 0.5
done
. "${ENV_PATH}"
cd "${H}/wtt"
export PATH="${H}/.bun/bin:$PATH"
nohup setsid bun src/server.ts >> "${LOG_PATH}" 2>&1 < /dev/null 9>&- &
`;

/**
 * Checks out refs/pull/<pr>/head in ~/wtt, installs Bun and dependencies,
 * writes the env file, start script and boot hook. Prints the deployed commit
 * sha on its last line. Doesn't start the app.
 */
export function deployScript(instanceId: string, pr: number): string {
  if (!/^[a-z0-9]+$/.test(instanceId)) throw new Error("bad instance id");
  if (!Number.isSafeInteger(pr) || pr <= 0) throw new Error("bad PR number");
  const ref = `+refs/pull/${pr}/head:refs/remotes/origin/pr-${pr}`;
  return `set -euo pipefail
export HOME=${H}
cd "${H}"
export PATH="${H}/.bun/bin:$PATH"
# One deploy or restart at a time.
mkdir -p "${H}/.wtt"
exec 9>"${H}/.wtt/deploy.lock"
flock -w 300 9
# Clone into a temporary folder and move it into place, so a clone that was
# cut off never leaves a half-made wtt behind.
fresh_clone() {
  rm -rf "${H}/wtt.tmp"
  git clone -q https://github.com/${REPO}.git "${H}/wtt.tmp"
  rm -rf "${H}/wtt"
  mv "${H}/wtt.tmp" "${H}/wtt"
}
# Re-clone when wtt isn't a working repository of its own (missing, or broken
# by an earlier cut-off deploy), or when fetching into it fails three times: a
# network blip must not delete the checkout the server is running from.
# git prints a symlink-resolved path, so compare it with the folder's own.
if [ ! -d "${H}/wtt" ] ||
  [ "$(git -C "${H}/wtt" rev-parse --show-toplevel 2>/dev/null)" != "$(cd "${H}/wtt" && pwd -P)" ]; then
  fresh_clone
fi
if ! git -C "${H}/wtt" fetch -q origin "${ref}" &&
  ! { sleep 3; git -C "${H}/wtt" fetch -q origin "${ref}"; } &&
  ! { sleep 3; git -C "${H}/wtt" fetch -q origin "${ref}"; }; then
  echo "fetch failed; cloning again" >&2
  fresh_clone
  git -C "${H}/wtt" fetch -q origin "${ref}"
fi
cd "${H}/wtt"
git checkout -q -f --detach "origin/pr-${pr}"
v=$(awk '$1 == "bun" {print $2}' .tool-versions)
# "1.5" means the newest 1.5.x, as in .github/actions/setup-bun.
case $v in *.*.*) ;; *)
  v=$(git ls-remote --tags https://github.com/oven-sh/bun "bun-v$v.*" |
    sed -n 's|.*refs/tags/bun-v\\([0-9.]*\\)$|\\1|p' | sort -V | tail -n 1) ;;
esac
if [ "$(bun --version 2>/dev/null)" != "$v" ]; then
  curl -fsSL https://bun.sh/install | bash -s "bun-v$v" >/dev/null
fi
bun install --frozen-lockfile >/dev/null 2>&1 || bun install >/dev/null
# Branches that still use Tailwind need the compiled CSS the dashboard imports.
if grep -q '"build:tailwind"' package.json; then bun run build:tailwind >/dev/null 2>&1; fi
mkdir -p "${H}/wtt-data" "${H}/.agent37/hooks"
if [ ! -f "${ENV_PATH}" ]; then
  secret=$(openssl rand -hex 32)
  password=$(openssl rand -base64 18 | tr -d '/+=')
  [ -n "$secret" ] && [ -n "$password" ] || { echo "could not generate secrets" >&2; exit 1; }
  (
    umask 077
    {
      echo "export NODE_ENV=production"
      echo "export BETTER_AUTH_SECRET=$secret"
      echo "export WTT_ADMIN_PASSWORD=$password"
      echo "export WTT_DATA_DIR=${H}/wtt-data"
    } > "${ENV_PATH}.tmp"
  )
  mv "${ENV_PATH}.tmp" "${ENV_PATH}"
fi
# Agent37's port URL scheme. Rewritten on every deploy so it is never stale.
sed -i '/^export WTT_BASE_URL=/d' "${ENV_PATH}"
echo "export WTT_BASE_URL=https://${instanceId}-${DASHBOARD_PORT}.agent37.app" >> "${ENV_PATH}"
cat > "${START_SCRIPT_PATH}" <<'START'
${startScript()}START
chmod 700 "${START_SCRIPT_PATH}"
# Boot hooks run as the image's default user; call the start script by its
# absolute path, replacing a line an older version of this tool wrote.
hook="${BOOT_HOOK_PATH}"
[ -s "$hook" ] || echo '#!/usr/bin/env bash' > "$hook"
sed -i '/${HOOK_MARK}$/d' "$hook"
echo '"${START_SCRIPT_PATH}" ${HOOK_MARK}' >> "$hook"
chmod +x "$hook"
git rev-parse HEAD
`;
}
