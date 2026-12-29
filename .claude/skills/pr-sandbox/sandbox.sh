#!/usr/bin/env bash
# Builds, refreshes and destroys a private Agent37 sandbox running one PR of
# luketurner/webhook-testing-tool. See SKILL.md in this folder.
#
#   sandbox.sh up <pr>       create the sandbox if missing, deploy the PR head, restart
#   sandbox.sh refresh <pr>  like up, but never creates an instance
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
[[ "$pr" =~ ^[0-9]+$ ]] || die "usage: sandbox.sh up|refresh|link|status|destroy <pr number>"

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

# Agent37's pagination shape for GET /instances is an assumption: we follow
# `next_cursor` (sent back as ?cursor=) or `has_more` with a numeric `page`
# (?page=). If it says there is more but gives neither, fail rather than
# report a missing sandbox. `|| exit 1` because $() doesn't inherit set -e.
# Oldest first, so concurrent runs agree on which duplicate to keep.
list_instances() { # prints a JSON array of this PR's instances
  local query="" res found="[]" next
  for _ in $(seq 1 100); do
    res=$(api GET "/instances$query") || exit 1
    found=$(jq -c --arg pr "$pr" --argjson found "$found" \
      '$found + [.data[] | select(.metadata.purpose == "pr-sandbox" and .metadata.pr == $pr)]
       | sort_by(.created_at, .id)' <<<"$res") || exit 1
    next=$(jq -r 'if (.next_cursor // "") != "" then "?cursor=\(.next_cursor | tostring | @uri)"
      elif .has_more == true and (.page | type) == "number" then "?page=\(.page + 1)"
      elif .has_more == true then "unknown"
      else "" end' <<<"$res") || exit 1
    if [ -z "$next" ]; then
      echo "$found"
      return 0
    fi
    [ "$next" != unknown ] && [ "$next" != "$query" ] || die "cannot page through GET /instances"
    query=$next
  done
  die "too many pages from GET /instances"
}

find_instance() { # prints the instance JSON for this PR, or nothing
  local all
  all=$(list_instances) || exit 1
  jq -c 'first // empty' <<<"$all"
}

wait_running() {
  local id=$1 status
  for _ in $(seq 1 60); do
    # A transient API error just means poll again.
    status=$(api GET "/instances/$id" | jq -r .status) || status=unknown
    case "$status" in
      running) return 0 ;;
      # A repeat start may be rejected while the instance wakes; keep polling.
      sleeping | stopped) api POST "/instances/$id/start" >/dev/null || true ;;
      failed | deleted) die "instance $id is $status" ;;
    esac
    sleep 5
  done
  die "instance $id did not reach running"
}

# jq: an expiry as Unix seconds, from a number, numeric string or ISO-8601 UTC
# string. Anything else becomes 0 (expired).
JQ_EPOCH='def epoch: try (
  if type == "number" then floor
  elif test("^[0-9]+$") then tonumber
  else sub("\\.[0-9]+"; "") | sub("\\+00:?00$"; "Z") | fromdateiso8601
  end) catch 0;'

patch_metadata() { # patch_metadata ID JSON: merge JSON into the metadata
  local inst
  inst=$(api GET "/instances/$1") || exit 1
  api PATCH "/instances/$1" \
    "$(jq -c --argjson new "$2" '{metadata: ((.metadata // {}) + $new)}' <<<"$inst")" >/dev/null
}

mint_link() { # mint_link ID -> signed-url JSON, expires_at in Unix seconds
  local link
  link=$(api POST "/instances/$1/signed-url" \
    "$(jq -n --argjson p $DASHBOARD_PORT --argjson t $LINK_TTL '{port: $p, ttl_seconds: $t}')") || exit 1
  link=$(jq -c "$JQ_EPOCH"' .expires_at |= epoch' <<<"$link") || exit 1
  patch_metadata "$1" "$(jq -c '{link_expires_at: (.expires_at | tostring)}' <<<"$link")" || exit 1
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
# One deploy or restart at a time.
mkdir -p "\$HOME/.wtt"
exec 9>"\$HOME/.wtt/deploy.lock"
flock -w 300 9
[ -d wtt/.git ] || git clone -q https://github.com/$REPO.git wtt
cd wtt
git fetch -q origin "+refs/pull/$pr/head:refs/remotes/origin/pr-$pr"
git checkout -q -f --detach "origin/pr-$pr"
v=\$(awk '\$1 == "bun" {print \$2}' .tool-versions)
# "1.5" means the newest 1.5.x, as in .github/actions/setup-bun.
case \$v in *.*.*) ;; *)
  v=\$(git ls-remote --tags https://github.com/oven-sh/bun "bun-v\$v.*" |
    sed -n 's|.*refs/tags/bun-v\([0-9.]*\)$|\1|p' | sort -V | tail -n 1) ;;
esac
if [ "\$(bun --version 2>/dev/null)" != "\$v" ]; then
  curl -fsSL https://bun.sh/install | bash -s "bun-v\$v" >/dev/null
fi
bun install --frozen-lockfile >/dev/null 2>&1 || bun install >/dev/null
# Branches that still use Tailwind need the compiled CSS the dashboard imports.
if grep -q '"build:tailwind"' package.json; then bun run build:tailwind >/dev/null 2>&1; fi
mkdir -p "\$HOME/wtt-data" "\$HOME/.agent37/hooks"
if [ ! -f "\$HOME/.wtt/env" ]; then
  secret=\$(openssl rand -hex 32)
  password=\$(openssl rand -base64 18 | tr -d '/+=')
  [ -n "\$secret" ] && [ -n "\$password" ] || { echo "could not generate secrets" >&2; exit 1; }
  (
    umask 077
    {
      echo "export NODE_ENV=production"
      echo "export BETTER_AUTH_SECRET=\$secret"
      echo "export WTT_ADMIN_PASSWORD=\$password"
      echo "export WTT_DATA_DIR=\$HOME/wtt-data"
    } > "\$HOME/.wtt/env.tmp"
  )
  mv "\$HOME/.wtt/env.tmp" "\$HOME/.wtt/env"
fi
# Agent37's port URL scheme. Rewritten on every deploy so it is never stale.
sed -i '/^export WTT_BASE_URL=/d' "\$HOME/.wtt/env"
echo "export WTT_BASE_URL=https://\$AGENT37_INSTANCE_ID-$DASHBOARD_PORT.agent37.app" >> "\$HOME/.wtt/env"
cat > "\$HOME/.wtt/start.sh" <<'START'
#!/usr/bin/env bash
exec 9>"\$HOME/.wtt/deploy.lock"
flock -w 300 9 || exit 1
# Wait for the old server to release its ports; force it after 10 seconds.
pkill -f 'bun src/server.ts' 2>/dev/null || true
for i in \$(seq 1 30); do
  pgrep -f 'bun src/server.ts' >/dev/null || break
  [ "\$i" -lt 20 ] || pkill -9 -f 'bun src/server.ts' 2>/dev/null || true
  sleep 0.5
done
. "\$HOME/.wtt/env"
cd "\$HOME/wtt"
export PATH="\$HOME/.bun/bin:\$PATH"
nohup setsid bun src/server.ts >> "\$HOME/wtt.log" 2>&1 < /dev/null 9>&- &
START
chmod 700 "\$HOME/.wtt/start.sh"
hook="\$HOME/.agent37/hooks/post-restart.sh"
[ -s "\$hook" ] || echo '#!/usr/bin/env bash' > "\$hook"
grep -q '.wtt/start.sh' "\$hook" || echo '"\$HOME/.wtt/start.sh" # pr-sandbox' >> "\$hook"
chmod +x "\$hook"
git rev-parse HEAD
EOF
}

case "$cmd" in
  up | refresh)
    inst=$(find_instance)
    if [ -z "$inst" ]; then
      if [ "$cmd" = refresh ]; then
        echo '{"exists": false}'
        exit 0
      fi
      inst=$(api POST /instances "$(jq -n --arg pr "$pr" '{
        template: "agent37-base",
        resources: {cpu: 2, memory: 4, disk: 4},
        name: "wtt-pr-\($pr)",
        metadata: {purpose: "pr-sandbox", repo: "luketurner/webhook-testing-tool", pr: $pr},
        auto_sleep: true,
        idle_timeout_seconds: 900,
        auto_delete_seconds: 1209600
      }')")
      # A concurrent run may have created one too: keep the oldest.
      all=$(list_instances)
      inst=$(jq -c --argjson mine "$inst" 'first // $mine' <<<"$all")
      for extra in $(jq -r '.[1:][].id' <<<"$all"); do
        api DELETE "/instances/$extra" >/dev/null || true # the other run may have
      done
      # The other run's cleanup may have deleted ours since we listed: look again.
      again=$(find_instance)
      inst=${again:-$inst}
    fi
    # "created" stays true until one run has completed the whole first deploy,
    # so a failed first `up` still hands out the password on the retry.
    created=$(jq '.metadata.provisioned != "true"' <<<"$inst")
    id=$(jq -r .id <<<"$inst")
    wait_running "$id"
    # The base image's env may not carry the id; pin it for the env file.
    deployed_sha=$(exec_sh "$id" "export AGENT37_INSTANCE_ID=$id; $(deploy_script)" 600 |
      grep -E '^[0-9a-f]{40}$' | tail -n 1)
    exec_sh "$id" '"$HOME/.wtt/start.sh"' 330 >/dev/null # may wait for the lock
    ok=false
    for _ in $(seq 1 30); do
      # Subshell: exec_sh exits on failure, even inside `if` or before `||`.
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
    exp=$(jq "$JQ_EPOCH"' .metadata.link_expires_at | epoch' <<<"$inst")
    link=null
    if $created || [ "$exp" -lt $(($(date +%s) + 86400)) ]; then
      link=$(mint_link "$id")
    fi
    password=null
    $created && password=$(exec_sh "$id" '. "$HOME/.wtt/env"; echo "$WTT_ADMIN_PASSWORD"' | head -n 1 | jq -R .)
    patch_metadata "$id" "$(jq -n --arg sha "$deployed_sha" '{sha: $sha, provisioned: "true"}')"
    jq -n --arg id "$id" --arg sha "$deployed_sha" --argjson created "$created" \
      --argjson link "$link" --argjson password "$password" --argjson exp "$exp" '{
        instance: $id, created: $created, sha: $sha,
        signed_url: ($link.url // null),
        link_expires_at: (($link.expires_at // $exp) | todate),
        admin_username: "admin@example.com", admin_password: $password
      }'
    ;;
  link)
    inst=$(find_instance)
    [ -n "$inst" ] || die "no sandbox for PR $pr"
    id=$(jq -r .id <<<"$inst")
    mint_link "$id" | jq '{signed_url: .url, link_expires_at: (.expires_at | todate)}'
    ;;
  status)
    inst=$(find_instance)
    [ -n "$inst" ] || {
      echo '{"exists": false}'
      exit 0
    }
    jq "$JQ_EPOCH"' {exists: true, instance: .id, status, sha: .metadata.sha, link_expires_at: (.metadata.link_expires_at | epoch | todate)}' <<<"$inst"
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
  *) die "unknown command '$cmd' (use up, refresh, link, status or destroy)" ;;
esac
