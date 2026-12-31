/** Fixed settings for the PR sandbox CLI. See .claude/skills/pr-sandbox. */

export const REPO = "luketurner/webhook-testing-tool";
export const API_BASE = "https://api.agent37.com/v1";
export const SANDBOX_BASE = "https://sandbox.agent37.app/v1";

/** The port the WTT dashboard listens on inside the instance. */
export const DASHBOARD_PORT = 3001;

/**
 * The port the WTT webhook server listens on inside the instance. Senders reach
 * it through a signed link too: the token rides in the `a37_token` query
 * parameter, which Agent37's edge accepts from any client and strips before
 * the request reaches WTT.
 */
export const WEBHOOK_PORT = 3000;

/** Agent37's maximum signed-link lifetime, 7 days. */
export const LINK_TTL_SECONDS = 604800;

/** `up` mints a new link when the current one expires within this window. */
export const LINK_RENEW_WITHIN_SECONDS = 86400;

/**
 * The image's default user's home, which is also the instance's persistent
 * disk. Every path on the instance is written out in full from this, so the
 * boot hook works whatever `$HOME` it runs with.
 */
export const INSTANCE_HOME = "/home/node";

export const ADMIN_USERNAME = "admin@example.com";

export const instanceCreateBody = (pr: number) => ({
  template: "agent37-base",
  resources: { cpu: 2, memory: 4, disk: 4 },
  name: `wtt-pr-${pr}`,
  metadata: { purpose: "pr-sandbox", repo: REPO, pr: String(pr) },
  auto_sleep: true,
  idle_timeout_seconds: 900,
  auto_delete_seconds: 1209600,
});
