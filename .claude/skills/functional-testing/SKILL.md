---
name: functional-testing
description: Run the real app, exercise a change end to end (curl for HTTP/TCP, a browser for the dashboard), and publish screenshots and request/response transcripts as PR evidence.
---

# Functional testing with evidence

Spec files prove units work. This proves the change works in the running app. Every PR from the issue steward needs both. Test the behavior the PR changes, including at least one failure or edge case, not just the happy path.

## 1. Start the app

Use a throwaway data directory so nothing leaks between runs:

```sh
export WTT_DATA_DIR=$(mktemp -d)
bun install
bun run dev > /tmp/wtt-dev.log 2>&1 &
# wait until all servers are listening
for i in $(seq 1 60); do grep -q "HTTP webhook server listening" /tmp/wtt-dev.log && break; sleep 1; done
```

Defaults: webhook server `http://localhost:3000`, dashboard `http://localhost:3001` (login `admin@example.com` / `admin123`), TCP `localhost:3002`. HTTPS, HTTP/2 and ACME are off unless you set the env vars in `src/docs/configuration.md`. Stop the server when you're done (`kill %1` or `pkill -f "bun --hot src/server.ts"`).

## 2. Exercise HTTP and TCP behavior

Capture full transcripts with `curl -i` (or `-v` when headers on the request side matter), and keep the exact commands:

```sh
curl -i -X POST 'http://localhost:3000/some/path?x=1' \
  -H 'content-type: application/json' -d '{"a":1}' | tee /tmp/evidence/01-post.txt
```

For TCP use `printf 'payload' | nc -q1 localhost 3002`. For dashboard APIs, sign in through the browser (below) and reuse its cookies, or call them from the page with `page.evaluate(fetch(...))`.

## 3. Exercise the dashboard in a browser

Playwright and Chromium are preinstalled; `require('playwright')` works from any directory. Keep the script outside the repo:

```js
const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
  await page.goto("http://localhost:3001/");
  await page.fill("#email", "admin@example.com");
  await page.fill("#password", "admin123");
  await page.click("button[type=submit]");
  await page.waitForLoadState("networkidle");
  // ...navigate to the changed screen, interact, assert...
  await page.screenshot({ path: "/tmp/evidence/02-dashboard.png" });
  await browser.close();
})();
```

Look at each screenshot yourself (read the image) before you use it as evidence. A screenshot of an error page or the login screen is not evidence.

## 4. Publish the evidence

PR descriptions can't take uploads through the API, so screenshots go on a per-issue evidence branch that is never merged:

```sh
B=claude/evidence-issue-<n>
if git ls-remote --exit-code --heads origin "$B" >/dev/null; then
  git fetch origin "$B" && git worktree add -B "$B" /tmp/evidence-wt FETCH_HEAD
else
  git worktree add --orphan -b "$B" /tmp/evidence-wt
fi
cp /tmp/evidence/*.png /tmp/evidence-wt/
cd /tmp/evidence-wt && git add . && git commit -m "claude: evidence for #<n>" && git push -u origin "$B"
```

Link images as `![what it shows](https://raw.githubusercontent.com/luketurner/webhook-testing-tool/claude/evidence-issue-<n>/02-dashboard.png)`. Paste request/response transcripts inline in fenced code blocks (trim long bodies, but keep the status line and the headers that matter).

## 5. Write the evidence section

In the PR body, under **Functional testing evidence**, list each scenario as: what you did, what you expected, what happened, and the transcript or screenshot. Say plainly if something didn't behave as expected and what you did about it.
