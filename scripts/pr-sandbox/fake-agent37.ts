/**
 * An in-memory fake of the Agent37 APIs the sandbox CLI calls, for specs.
 * Pass `fake.fetch` to createAgent37Client. It keeps instances, records every
 * request, and emulates exec closely enough for the commands: background runs
 * finish at once with `deployOutput` (or empty output), and their files can be
 * read back the way exec.ts polls them.
 */
import { createAgent37Client } from "./agent37-client";
import type { SandboxContext } from "./context";

export interface FakeInstance {
  id: string;
  status: string;
  metadata: Record<string, unknown> | null;
  created?: number | string;
  created_at?: number | string;
}

export interface RecordedRequest {
  method: string;
  path: string;
  body: unknown;
}

const API = "https://api.test/v1";
const SANDBOX = "https://sandbox.test/v1";

export class FakeAgent37 {
  instances = new Map<string, FakeInstance>();
  requests: RecordedRequest[] = [];
  /** What a background deploy writes to its output file. */
  deployOutput = `Cloning...\n${"a".repeat(40)}\n`;
  /** Exit code of background runs. */
  backgroundExitCode = 0;
  /** Background runs never finish. */
  backgroundHangs = false;
  /** Fails the first N requests whose path matches with this status/body. */
  failures: { match: RegExp; status: number; body: string; times: number }[] =
    [];
  /** Page size for GET /instances; Infinity disables paging. */
  pageSize = Infinity;
  pageStyle: "cursor" | "page" | "broken" = "cursor";
  /** Return this many instances on create (simulating a concurrent run). */
  extraCreates = 0;
  password = "s3cret";
  signedUrlExpiry = 2_000_000_000;

  private nextId = 0;
  private clock = 1_700_000_000;
  private runs = new Map<string, { out: string; code: number }>();

  addInstance(pr: number, extra: Partial<FakeInstance> = {}): FakeInstance {
    const inst: FakeInstance = {
      id: `inst${String(this.nextId++).padStart(6, "0")}`,
      status: "running",
      metadata: { purpose: "pr-sandbox", repo: "x/y", pr: String(pr) },
      created: this.clock++,
      ...extra,
    };
    this.instances.set(inst.id, inst);
    return inst;
  }

  /** Requests other than exec polling, as "METHOD /path". */
  calls(): string[] {
    return this.requests.map((r) => `${r.method} ${r.path}`);
  }

  patches(): unknown[] {
    return this.requests.filter((r) => r.method === "PATCH").map((r) => r.body);
  }

  context(): SandboxContext {
    let id = 0;
    let now = 1_800_000_000;
    const sleep = async (ms: number) => {
      now += Math.ceil(ms / 1000);
    };
    return {
      client: createAgent37Client({
        apiKey: "test-key",
        fetch: this.fetch,
        sleep,
        apiBase: API,
        sandboxBase: SANDBOX,
      }),
      sleep,
      now: () => now,
      randomId: () => `r${id++}`,
    };
  }

  fetch = async (url: string, init: RequestInit): Promise<Response> => {
    const method = init.method ?? "GET";
    const body: unknown =
      typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    const path = url.replace(API, "").replace(SANDBOX, "");
    this.requests.push({ method, path, body });

    const failure = this.failures.find(
      (f) => f.times > 0 && f.match.test(path),
    );
    if (failure) {
      failure.times--;
      return new Response(failure.body, { status: failure.status });
    }
    if (url.startsWith(SANDBOX)) return this.exec(path, body);
    return this.api(method, path, body);
  };

  private json(data: unknown, status = 200) {
    return Response.json(data, { status });
  }

  private api(method: string, path: string, body: unknown): Response {
    const list = /^\/instances(\?(cursor|page)=(\d+))?$/.exec(path);
    if (method === "GET" && list) {
      const all = [...this.instances.values()].reverse(); // newest first
      const start = list[3] === undefined ? 0 : Number(list[3]);
      const data = all.slice(start, start + this.pageSize);
      const more = start + this.pageSize < all.length;
      if (!more) return this.json({ data });
      if (this.pageStyle === "cursor") {
        return this.json({ data, next_cursor: String(start + this.pageSize) });
      }
      if (this.pageStyle === "page") {
        // Pages counted in page-size steps; "page" holds the start offset
        // here so the fake can stay stateless.
        return this.json({
          data,
          has_more: true,
          page: start + this.pageSize - 1,
        });
      }
      return this.json({ data, has_more: true });
    }
    if (method === "POST" && path === "/instances") {
      const pr = Number((body as { metadata: { pr: string } }).metadata.pr);
      for (let i = 0; i < this.extraCreates; i++) this.addInstance(pr);
      const inst = this.addInstance(pr, { status: "provisioning" });
      inst.status = "running";
      return this.json({ ...inst, status: "provisioning" });
    }
    const one = /^\/instances\/([a-z0-9]+)(\/[a-z-]+)?$/.exec(path);
    const inst = one ? this.instances.get(one[1]!) : undefined;
    if (!one || !inst) return this.json({ error: { code: "not_found" } }, 404);
    const sub = one[2];
    if (method === "GET" && !sub) return this.json(inst);
    if (method === "DELETE" && !sub) {
      this.instances.delete(inst.id);
      return this.json({ id: inst.id, status: "deleted" });
    }
    if (method === "PATCH" && !sub) {
      const patch = body as { metadata?: Record<string, unknown> };
      inst.metadata = { ...inst.metadata, ...patch.metadata };
      return this.json(inst);
    }
    if (method === "POST" && sub === "/start") {
      inst.status = "running";
      return this.json({ id: inst.id, status: "running" });
    }
    if (method === "POST" && sub === "/signed-url") {
      const { port } = body as { port: number };
      return this.json({
        url: `https://${inst.id}-${port}.agent37.app/?a37_token=tok`,
        port,
        expires_at: this.signedUrlExpiry,
        domain_urls: [],
      });
    }
    return this.json({ error: { code: "not_found" } }, 404);
  }

  private exec(path: string, body: unknown): Response {
    const id = /^\/instances\/([a-z0-9]+)\/exec$/.exec(path)?.[1];
    if (!id || !this.instances.has(id))
      return this.json({ error: "not_found" }, 404);
    const req = body as { command: string; background?: boolean };
    const result = (stdout: string, exit_code = 0) =>
      this.json({ exit_code, stdout, stderr: "", truncated: false });

    if (req.background) {
      const run = /\.wtt\/runs\/([\w-]+)\.out/.exec(req.command)?.[1];
      if (!run) return this.json({ error: { code: "invalid_request" } }, 400);
      const script = decodeScript(req.command);
      const out = script.includes("git rev-parse HEAD")
        ? this.deployOutput
        : "";
      if (!this.backgroundHangs) {
        this.runs.set(run, { out, code: this.backgroundExitCode });
      }
      return this.json({ pid: 4242 });
    }
    const code = /cat \S+\/runs\/([\w-]+)\.code/.exec(req.command)?.[1];
    if (code) {
      const run = this.runs.get(code);
      return run ? result(`${run.code}\n`) : result("", 1);
    }
    const out = /tail -c \d+ \S+\/runs\/([\w-]+)\.out/.exec(req.command)?.[1];
    if (out) return result(this.runs.get(out)?.out ?? "");
    if (req.command.startsWith("rm -f") || req.command.startsWith("kill")) {
      return result("");
    }
    const script = decodeScript(req.command);
    if (script.includes("WTT_ADMIN_PASSWORD"))
      return result(`${this.password}\n`);
    return result("");
  }
}

function decodeScript(command: string): string {
  const b64 = /echo ([A-Za-z0-9+/=]+) \| base64 -d/.exec(command)?.[1];
  return b64 === undefined ? "" : Buffer.from(b64, "base64").toString();
}
