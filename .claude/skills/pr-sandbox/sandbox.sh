#!/usr/bin/env bash
# Builds, refreshes and destroys a private Agent37 sandbox running one PR of
# luketurner/webhook-testing-tool. See SKILL.md in this folder; the code is in
# scripts/pr-sandbox/.
#
#   sandbox.sh up|refresh|link|status|destroy <pr>
set -euo pipefail
cd "$(dirname "$0")/../../.."
# A fresh checkout may not have its dependencies (zod) installed yet.
[ -d node_modules/zod ] || bun install --frozen-lockfile >&2
exec bun scripts/pr-sandbox/cli.ts "$@"
