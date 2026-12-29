#!/usr/bin/env bash
# Builds, refreshes and destroys a private Agent37 sandbox running one PR of
# luketurner/webhook-testing-tool. See SKILL.md in this folder.
#
#   sandbox.sh up <pr>       create the sandbox if missing, deploy the PR head, restart
#   sandbox.sh link <pr>     mint a fresh signed dashboard link (7 days)
#   sandbox.sh status <pr>   show the instance and what it runs
#   sandbox.sh destroy <pr>  delete the instance for good
#
# Needs AGENT37_API_KEY, curl and jq. Prints the results as one JSON object on
# stdout. The signed link and admin password in that output are secrets: post
# them only in the private project thread, never on GitHub.
set -euo pipefail
shopt -s inherit_errexit

REPO=luketurner/webhook-testing-tool
API=https://api.agent37.com/v1
SANDBOX=https://sandbox.agent37.app/v1
DASHBOARD_PORT=3001
LINK_TTL=604800 # Agent37's maximum, 7 days

die() {
  echo "sandbox.sh: $*" >&2
  exit 1
}

[ -n "${AGENT37_API_KEY:-}" ] || die "AGENT37_API_KEY is not set"
cmd=${1:-}
pr=${2:-}
[[ "$pr" =~ ^[0-9]+$ ]] || die "usage: sandbox.sh up|link|status|destroy <pr number>"

api() { # api METHOD PATH [JSON]
  curl -sS --fail-with-body -X "$1" "$API$2" \
    -H "Authorization: Bearer $AGENT37_API_KEY" \
    -H "Content-Type: application/json" ${3:+-d "$3"}
}

# exec_sh ID SCRIPT [TIMEOUT] -> prints stdout, fails on a non-zero exit code.
# Runs as the image's default user (node), whose home /home/node is the
# instance's persistent disk.
exec_sh() {
  local body out code
  # exec runs commands with sh; pipe the script to bash so bash features work.
  body=$(jq -n --arg c "echo $(printf '%s' "$2" | base64 -w0) | base64 -d | bash" --argjson t "${3:-120}" '{command: $c, timeout: $t}')
  out=$(curl -sS --fail-with-body -X POST "$SANDBOX/instances/$1/exec" \
    -H "X-Agent37-Key: $AGENT37_API_KEY" -H "Content-Type: application/json" \
    --max-time 900 -d "$body")
  code=$(jq -r '.exit_code' <<<"$out")
  if [ "$code" != 0 ]; then
    jq -r '.stdout, .stderr' <<<"$out" | tail -n 40 >&2
    die "command on $1 exited with $code"
  fi
  jq -r '.stdout' <<<"$out"
}

find_instance() { # prints the instance JSON for this PR, or nothing
  api GET /instances | jq -c --arg pr "$pr" \
    '[.data[] | select(.metadata.purpose == "pr-sandbox" and .metadata.pr == $pr)] | first // empty'
}

wait_running() {
  local id=$1 status
  for _ in $(seq 1 60); do
    status=$(api GET "/instances/$id" | jq -r .status)
    case "$status" in
      running) return 0 ;;
      sleeping | stopped) api POST "/instances/$id/start" >/dev/null ;;
      failed | deleted) die "instance $id is $status" ;;
    esac
    sleep 5
  done
  die "instance $id did not reach running"
}

mint_link() { # mint_link ID -> signed-url JSON
  local link
  link=$(api POST "/instances/$1/signed-url" \
    "$(jq -n --argjson p $DASHBOARD_PORT --argjson t $LINK_TTL '{port: $p, ttl_seconds: $t}')")
  api PATCH "/instances/$1" \
    "$(jq -n --arg pr "$pr" --arg sha "${deployed_sha:-}" --arg exp "$(jq -r .expires_at <<<"$link")" \
      '{metadata: ({purpose: "pr-sandbox", repo: "luketurner/webhook-testing-tool", pr: $pr, link_expires_at: $exp} + (if $sha == "" then {} else {sha: $sha} end))}')" >/dev/null
  echo "$link"
}

# Deploys refs/pull/<pr>/head into ~/wtt and (re)starts the app. Secrets are
# generated on the instance on first deploy and never leave it, except the
# admin password, which `up` prints for the private thread.
deploy_script() {
  cat <<EOF
set -euo pipefail
cd "\$HOME"
export PATH="\$HOME/.bun/bin:\$PATH"
[ -d wtt/.git ] || git clone -q https://github.com/$REPO.git wtt
cd wtt
git fetch -q origin "+refs/pull/$pr/head:refs/remotes/origin/pr-$pr"
git checkout -q -f --detach "origin/pr-$pr"
# Install the newest Bun on the major.minor line the repo pins in
# .tool-versions (e.g. "bun 1.5"); the image has no Bun.
line=\$(awk '\$1 == "bun" {print \$2}' .tool-versions)
case "\$(bun --version 2>/dev/null || true)" in
  "\$line" | "\$line".*) ;;
  *)
    want=\$(npm view "bun@~\$line" version --json 2>/dev/null |
      node -pe 'const v = JSON.parse(require("fs").readFileSync(0, "utf8")); [].concat(v).at(-1)')
    curl -fsSL https://bun.sh/install | bash -s "bun-v\$want" >/dev/null 2>&1
    ;;
esac
bun install --frozen-lockfile >/dev/null 2>&1 || bun install >/dev/null
# Branches that still use Tailwind need the compiled CSS the dashboard imports.
if grep -q '"build:tailwind"' package.json; then bun run build:tailwind >/dev/null 2>&1; fi
mkdir -p "\$HOME/.wtt" "\$HOME/wtt-data" "\$HOME/.agent37/hooks"
if [ ! -f "\$HOME/.wtt/env" ]; then
  umask 077
  {
    echo "export NODE_ENV=production"
    echo "export BETTER_AUTH_SECRET=\$(openssl rand -hex 32)"
    echo "export WTT_ADMIN_PASSWORD=\$(openssl rand -base64 18 | tr -d '/+=')"
    echo "export WTT_BASE_URL=https://\$AGENT37_INSTANCE_ID-$DASHBOARD_PORT.agent37.app"
    echo "export WTT_DATA_DIR=\$HOME/wtt-data"
  } > "\$HOME/.wtt/env"
fi
cat > "\$HOME/.wtt/start.sh" <<'START'
#!/usr/bin/env bash
pkill -f 'bun src/server.ts' 2>/dev/null || true
sleep 1
. "\$HOME/.wtt/env"
cd "\$HOME/wtt"
nohup setsid "\$HOME/.bun/bin/bun" src/server.ts >> "\$HOME/wtt.log" 2>&1 < /dev/null &
START
chmod 700 "\$HOME/.wtt/start.sh"
hook="\$HOME/.agent37/hooks/post-restart.sh"
touch "\$hook"
grep -q '.wtt/start.sh' "\$hook" || echo '"\$HOME/.wtt/start.sh" # pr-sandbox' >> "\$hook"
chmod +x "\$hook"
git rev-parse HEAD
EOF
}

case "$cmd" in
  up)
    inst=$(find_instance)
    created=false
    if [ -z "$inst" ]; then
      inst=$(api POST /instances "$(jq -n --arg pr "$pr" '{
        template: "agent37-base",
        resources: {cpu: 2, memory: 4, disk: 4},
        name: "wtt-pr-\($pr)",
        metadata: {purpose: "pr-sandbox", repo: "luketurner/webhook-testing-tool", pr: $pr},
        auto_sleep: true,
        idle_timeout_seconds: 900,
        auto_delete_seconds: 1209600
      }')")
      created=true
    fi
    id=$(jq -r .id <<<"$inst")
    wait_running "$id"
    # The base image's env may not carry the id; pin it for the env file.
    deployed_sha=$(exec_sh "$id" "export AGENT37_INSTANCE_ID=$id; $(deploy_script)" 600 | grep -E '^[0-9a-f]{40}$' | tail -n 1)
    exec_sh "$id" '"$HOME/.wtt/start.sh"' 30 >/dev/null
    ok=false
    for _ in $(seq 1 30); do
      # Subshell: exec_sh exits on failure, and a probe may fail while the app boots.
      if (exec_sh "$id" "curl -fsS -o /dev/null http://localhost:$DASHBOARD_PORT/" 15) >/dev/null 2>&1; then
        ok=true
        break
      fi
      sleep 3
    done
    $ok || {
      (exec_sh "$id" 'tail -n 40 "$HOME/wtt.log"' >&2) || true
      die "the app on $id did not answer on port $DASHBOARD_PORT"
    }
    # Mint a link on create, or when the current one expires within a day.
    exp=$(jq -r '.metadata.link_expires_at // 0' <<<"$inst")
    link=null
    if $created || [ "$exp" -lt $(($(date +%s) + 86400)) ]; then
      link=$(mint_link "$id")
    else
      api PATCH "/instances/$id" \
        "$(jq -n --argjson m "$(jq -c .metadata <<<"$inst")" --arg sha "$deployed_sha" '{metadata: ($m + {sha: $sha})}')" >/dev/null
    fi
    password=null
    $created && password=$(exec_sh "$id" '. "$HOME/.wtt/env"; echo "$WTT_ADMIN_PASSWORD"' | head -n 1 | jq -R .)
    jq -n --arg id "$id" --arg sha "$deployed_sha" --argjson created "$created" \
      --argjson link "$link" --argjson password "$password" --arg exp "$exp" '{
        instance: $id, created: $created, sha: $sha,
        signed_url: ($link.url // null),
        link_expires_at: (($link.expires_at // ($exp | tonumber)) | todate),
        admin_username: "admin@example.com", admin_password: $password
      }'
    ;;
  link)
    inst=$(find_instance)
    [ -n "$inst" ] || die "no sandbox for PR $pr"
    id=$(jq -r .id <<<"$inst")
    deployed_sha=$(jq -r '.metadata.sha // ""' <<<"$inst")
    mint_link "$id" | jq '{signed_url: .url, link_expires_at: (.expires_at | todate)}'
    ;;
  status)
    inst=$(find_instance)
    [ -n "$inst" ] || {
      echo '{"exists": false}'
      exit 0
    }
    jq '{exists: true, instance: .id, status, sha: .metadata.sha, link_expires_at: ((.metadata.link_expires_at // "0") | tonumber | todate)}' <<<"$inst"
    ;;
  destroy)
    inst=$(find_instance)
    [ -n "$inst" ] || {
      echo '{"deleted": false, "reason": "no sandbox for this PR"}'
      exit 0
    }
    api DELETE "/instances/$(jq -r .id <<<"$inst")"
    echo
    ;;
  *) die "unknown command '$cmd' (use up, link, status or destroy)" ;;
esac
