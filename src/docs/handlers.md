# Handler Documentation

Handlers are Typescript functions that process incoming HTTP requests in the Webhook Testing Tool. They execute in a secure, sandboxed environment and can modify responses, validate data, and maintain state.

## How Handlers Work

### Execution Environment

Handlers are transpiled from Typescript and executed in a sandboxed context with a limited set of global objects available. They can:

1. Read request data from the `req` global object.
2. Modify the HTTP response that will be sent to the client with the `resp` global object.
3. Access request-local state in `locals` or globally shared state in `shared`.
4. Access additional execution context from `ctx`.
5. Use a collection of utilities like `sleep`, `forward`, `jwt`, and `console`.
6. Read and write stored files with `files`, and parse uploads with `parseMultipart`.
7. Use the es-toolkit library as `_`.

### Handler Chains

All handlers that match an incoming request are executed in order. You can use this to create "middleware" handlers that encapsulate shared logic like:

- Authentication/authorization
- Logging
- Setting custom headers (e.g. CORS)

Handlers for one request run one at a time: the next one starts only when the previous one has finished, including anything it awaits. Handlers for different requests can run at the same time.

Aside from mutating the `resp` object, handlers can share internal state with each other via the `locals` object.

For code that several handlers need, you can also write a [handler module](#handler-modules) that other handlers import.

## Available Global Objects

### Request Object (`req`)

The request object contains incoming HTTP request data and is **read-only**.

```javascript
// Access request method
console.log(req.method); // "GET", "POST", etc., or any other method the client sent

// Access the path, without the host or query string
console.log(req.url); // "/api/webhook"

// Access headers (array of [key, value] pairs)
req.headers.forEach(([key, value]) => {
  console.log(`${key}: ${value}`);
});

// Find specific header
const contentType = req.headers.find(([key]) => 
  key.toLowerCase() === 'content-type'
)?.[1];

// Access query parameters
req.query.forEach(([key, value]) => {
  console.log(`${key}=${value}`);
});

// Access request body (a base64 string, or null if there is none).
// A compressed body (gzip, deflate, br, zstd) has already been decoded.
if (req.body) {
  console.log(atob(req.body));
}

// Access route parameters (when using parameterized paths)
console.log(req.params.id);     // For path "/users/:id"
console.log(req.params.userId); // For path "/users/:userId/posts/:postId"
```

In a handler for all methods (`*`), `req.url` doesn't include the handler's own path: with the path `/auth`, a request to `/auth/login` has the `req.url` `/login`. The full path is always in `ctx.requestEvent.request_url`.

### Response Object (`resp`)

The response object allows you to modify the HTTP response sent back to the client.

```javascript
// Set status code
resp.status = 201;

// Set status message (optional)
resp.statusMessage = "Created";

// Add headers
resp.headers.push(["Content-Type", "application/json"]);
resp.headers.push(["X-Custom-Header", "custom-value"]);

// Repeat a header to send it more than once
resp.headers.push(["Set-Cookie", "a=1"]);
resp.headers.push(["Set-Cookie", "b=2"]);

// Set response body
resp.body = {
  success: true,
  message: "Request processed successfully"
};

// Or set text response
resp.body = "Hello, World!";

// Set binary response body (base64 encoded)
resp.body_raw = "SGVsbG8gV29ybGQ="; // "Hello World" in base64
```

Headers that can only have one value, such as `Content-Type` and `Location`, aren't repeated: the last one wins.

#### Response Body Options

The response object supports multiple body properties:

- **`resp.body`** - For text/JSON responses. Content is automatically encoded to base64.
- **`resp.body_raw`** - For binary responses. Content must be base64-encoded string.
- **`resp.socket`** - For raw socket data. Bypasses HTTP protocol entirely (see below).

When both `body` and `body_raw` are set, `body_raw` takes precedence:

```javascript
// Text response (automatically encoded)
resp.body = "Hello, World!";

// JSON response (automatically encoded)
resp.body = { message: "Success", data: [1, 2, 3] };

// Binary response (must be base64 encoded)
resp.body_raw = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="; // 1x1 pixel PNG

// body_raw takes precedence when both are set
resp.body = "This will be ignored";
resp.body_raw = "SGVsbG8gV29ybGQ="; // This will be returned
```

#### Raw Socket Data (`resp.socket`)

For advanced testing scenarios, you can write raw data directly to the TCP socket, bypassing the HTTP protocol entirely. When `resp.socket` is set, all other response properties (`status`, `headers`, `body`, etc.) are ignored:

```javascript
// Write raw data to socket (no HTTP headers)
resp.socket = "This is raw socket data\n";

// Simulate a partial HTTP response
resp.socket = "HTTP/1.1 200 OK\r\n"; // Incomplete - connection will close
```

This is useful for testing client behavior with:
- Malformed HTTP responses
- Incomplete responses
- Custom protocols over HTTP connections

**Note:** `resp.socket` only works over HTTP/1.1. When [HTTP/2](./http2.md) is enabled, it is served on the same HTTPS port, and clients that offer h2 (curl's default over https, browsers) will negotiate it, so force HTTP/1.1 (e.g. `curl --http1.1`). Raw bytes would corrupt HTTP/2's binary framing, so a request served over [HTTP/2](./http2.md) has its stream reset instead.

### Context Object (`ctx`)

The context object provides additional request information and is **read-only**.

```javascript
// Access full request event data
console.log(ctx.requestEvent.id); // Request ID
console.log(ctx.requestEvent.request_timestamp); // When request was received
console.log(ctx.requestEvent.tls_info); // TLS details (HTTPS port only); see TLS docs

// Access JWT verification results (if JWT configured)
if (ctx.jwtVerification) {
  console.log(ctx.jwtVerification.isValid);
  console.log(ctx.jwtVerification.error);
}

// Access client certificate (mTLS) results (if a client certificate CA is configured)
if (ctx.clientCertVerification) {
  console.log(ctx.clientCertVerification.isValid);
  console.log(ctx.clientCertVerification.subject);
}
```

### Locals Object (`locals`)

Share data between handlers within the same request.

```javascript
// Store data in first handler
locals.userId = "12345";
locals.validationResult = { isValid: true };

// Access data in subsequent handlers
if (locals.userId) {
  console.log("User ID:", locals.userId);
}
```

### Shared State (`shared`)

Persist data across all requests and handlers. Data survives server restarts.

```javascript
// Initialize counter if not exists
if (!shared.requestCount) {
  shared.requestCount = 0;
}

// Increment counter
shared.requestCount++;

// Store user data
shared.users = shared.users || {};
shared.users[userId] = { name: "John Doe", lastSeen: Date.now() };

console.log("Total requests:", shared.requestCount);
```

#### How `shared` works

Every handler running at the same time, HTTP or TCP, gets the same live object, so each one sees the others' changes right away. It is loaded from the database when a handler starts and no other is running.

It is saved whenever a handler finishes, including when it throws, and once a second while any handler is running. If `wtt` is killed, you can lose about the last second of changes made by handlers that were still running. If writing to the database fails, the changes stay in memory and the save is retried every second until it succeeds.

**Don't hold a value across an `await`.** Other handlers can only change `shared` while yours is waiting at an `await`. `shared.count++` is safe, but this can undo another handler's change:

```javascript
const count = shared.count;
await sleep(100);
shared.count = count + 1; // overwrites changes made during the sleep
```

**Store only plain JSON data**: strings, numbers, booleans, `null`, arrays, and plain objects.

- Other types work until `shared` is reloaded, and then change. A `Date` becomes a string, a `Map` becomes `{}`, and functions disappear. Store `Date.now()` rather than `new Date()`.
- A value that can't be converted to JSON, such as a `BigInt` or a circular reference, isn't saved. That top-level key keeps its last saved value, and the handler's console output gets a `[WARN]` line. Other keys are saved as usual.
- `instanceof` is unreliable for objects that another handler run created. Use `Array.isArray(shared.list)` instead of `shared.list instanceof Array`. For the same reason, `_.isDate`, `_.isMap`, `_.isSet` and `_.isRegExp` return `false` for those values, and `_.cloneDeep` returns a broken copy of such a `Date`, `Map` or `Set`. Plain objects and arrays work normally with `_`.
- Objects are stored by reference, not copied. After `shared.last = resp`, later changes to `resp` also change `shared.last`.
- Values from `req` and `ctx` are read-only, including when stored in `shared`. Store a copy, e.g. `shared.headers = JSON.parse(JSON.stringify(req.headers))`.

### Files (`files`) and uploads (`parseMultipart`)

Handlers share a file system stored in the database. `files` reads, writes, lists, moves and deletes files and folders, and `files.serve(path)` sends a stored file as the response. `await parseMultipart()` parses a `multipart/form-data` upload into its fields and files.

```javascript
// POST /upload: save each uploaded file under /uploads
const form = await parseMultipart();
if (!form) throw new UnsupportedMediaTypeError("Send multipart/form-data");
for (const upload of form.files) {
  files.write(`/uploads/${upload.filename}`, upload.content);
}

// GET /logo.png: serve a stored file
if (!files.serve("/images/logo.png")) resp.status = 404;
```

See [Files](./files.md) for the full reference and more examples.

### Console Object (`console`)

Capture debug information and logs.

```javascript
console.log("Processing request");
console.info("User authenticated successfully");
console.warn("Rate limit approaching");
console.error("Validation failed");
console.debug("Debug information");
```

Output is captured and stored with the handler execution, viewable in the admin interface.

### Sleep utility (`sleep`)

Use `sleep(ms)` to pause execution of the handler, e.g. to create artificial delays or trigger client timeouts.

```javascript
await sleep(100);
```

Handler code is automatically wrapped in an `async` function, so you can use top-level `await` in the handler body. The code editor accepts top-level `await` and `for await` too.

Always `await` promises you create. `wtt` doesn't wait for one you don't, so what it does later may not be recorded or saved, and if it rejects, the error appears only in the server log. The same applies to a `_.debounce` or `_.throttle` callback that runs after the handler has finished: its changes to `shared` are lost if no other handler is running at that moment. To run a waiting callback before the handler ends, call `flush()` on the debounced or throttled function.

### Utility functions (`_`)

The [es-toolkit](https://es-toolkit.dev) library is available as `_`, with functions for working with arrays, objects, strings, promises, and more. The code editor autocompletes them. See the [es-toolkit reference](https://es-toolkit.dev/reference/array/at.html) for the full list.

```javascript
// Group query parameters by name
const params = _.groupBy(req.query, ([key]) => key);

// Pick some fields from a JSON body
const body = JSON.parse(atob(req.body));
resp.body = _.pick(body, ["id", "email"]);

// Compare values deeply
if (!_.isEqual(body.tags, ["a", "b"])) {
  throw new UnprocessableEntityError("Unexpected tags");
}

// Retry something that may fail, waiting 100 ms between attempts
const result = await _.retry(async () => doSomething(), {
  retries: 3,
  delay: 100,
});
```

Notes:

- This is the standard `es-toolkit`, not the lodash-compatible `es-toolkit/compat`. Some lodash functions, such as `_.get` and `_.set`, aren't included, and some behave differently. For example, `_.delay(ms)` returns a promise.
- `_.isError` and `_.isPromise`, like `instanceof Error` and `instanceof Promise`, return `false` for errors and promises that WTT creates, such as `BadRequestError` and the results of `sleep()` and `forward()`. To check for these errors, use `e instanceof BadRequestError` (or another specific error class), or `e instanceof HandlerError` for any of the HTTP errors.
- The library is loaded the first time a handler uses `_` in each execution, which takes about 1 ms. Handlers that don't use `_` aren't affected.
- You can still declare your own `_` variable, which replaces the library in that handler.

### Base64 Encoding/Decoding (`btoa`, `atob`)

Use `btoa` to encode strings to base64 and `atob` to decode base64 strings.

```javascript
// Encode a string to base64
const encoded = btoa("Hello, World!");

// Decode a base64 string
const decoded = atob("SGVsbG8sIFdvcmxkIQ==");
```

### Forwarding requests (`forward`)

Use `forward` to turn a handler into a reverse proxy. It sends the request to another server and returns the response, which you can change before replying.

```javascript
await forward(baseUrl, request, options);
```

A complete proxy is one line. The `resp` object is untouched until you assign to it:

```javascript
Object.assign(resp, await forward("http://keycloak:8080"));
```

To make it cover every path and method, set the handler's method to `*` and its path to `/`, or to a prefix such as `/auth`.

A guard handler on one path, such as `/admin`, doesn't protect the backend from a broader forwarding handler. Handlers match the path as it was sent, so `//admin` and `/%61dmin` skip the guard but are still forwarded, and the backend may read them as `/admin`. Check access in the forwarding handler itself, or in a `*` handler on `/` that runs before it and throws. Either way, allow only the paths you expect rather than blocking `/admin`.

Each call is recorded as an **Outbound** request that shows exactly what was sent and what came back. It's linked to the original request in the dashboard, in both directions. See [Inspecting requests](./inspecting-requests.md).

#### Changing the request

The second argument is the request to send. It defaults to `req`, and has the same shape. `req` is read-only, so copy it:

```javascript
const forwardResponse = await forward("http://keycloak:8080", {
  ...req,
  headers: [...req.headers, ["x-forwarded-by", "webhook-testing-tool"]],
});
Object.assign(resp, forwardResponse);
```

- `method`, `url`, `headers`, and `query` are required, and `body` is optional.
- `headers` and `query` are lists of `[name, value]` pairs, not objects.
- `body` is a base64 string, like `req.body`. Use `btoa()` to encode text, or leave it out to send no body.
- `url` is a path. It's added to the end of the base URL's path, and `query` is added after it. It's always a path, even if it starts with `//`: the host comes from the base URL. `.` and `..` segments are resolved, and `forward` throws if they lead outside the base URL's path.

A `*` handler on `/auth` sees `/auth/realms/x` as `/realms/x` in `req.url`, but `forward` sends the full original path unless you set `url` to something else. To send `/realms/x`, use the `stripPrefix` option.

`forward` can't tell a `url` you didn't change from one you set to the same value. So in that handler, `{ ...req, url: "/health" }` sends `/health` for a request to `/auth/login`, but `/auth/health` for a request to `/auth/health`. When you set `url` yourself, pass `stripPrefix` so that it's always sent as written:

```javascript
await forward("http://keycloak:8080", { ...req, url: "/health" }, { stripPrefix: true });
```

#### Changing the response

`forward` returns `{ status, statusMessage, headers, body_raw }`. `body_raw` is base64, so binary data is safe. After assigning it to `resp`, change `resp.body_raw` rather than `resp.body`, because `body_raw` takes precedence:

```javascript
Object.assign(resp, await forward("http://localhost:8080"));
resp.headers.push(["x-proxied", "true"]);

const data = JSON.parse(atob(resp.body_raw));
data.patched = true;
resp.body_raw = btoa(JSON.stringify(data));
```

Compressed responses are passed on as they are: `resp.body_raw` holds the bytes as the server sent them, and the client gets them that way. The request log stores both the forwarded request's response and the response your handler sent decoded (`gzip`, `deflate`, `br` and `zstd`, up to three encodings and 10 MB), with the compressed bytes kept alongside (see [Inspecting requests](./inspecting-requests.md)). If you want to edit the body, remove `accept-encoding` from the request headers so that the server doesn't compress it. `atob` and `btoa` work on bytes, so take care when editing text that isn't ASCII.

Over HTTP/1.1, `wtt` turns a 200 into an empty 304 if the client's `If-None-Match` matches the `ETag`, or its `If-Modified-Since` is no older than `Last-Modified`, even when those came from the server. The server can also answer 304 itself. If you edit the body, the client could then keep its old copy, so remove these headers:

```javascript
const without = (headers, names) =>
  headers.filter(([name]) => !names.includes(name.toLowerCase()));

Object.assign(resp, await forward("http://localhost:8080", {
  ...req,
  headers: without(req.headers, ["if-none-match", "if-modified-since", "accept-encoding"]),
}));
resp.headers = without(resp.headers, ["etag", "last-modified"]);
resp.body_raw = btoa(atob(resp.body_raw).replaceAll("http://", "https://"));
```

`wtt` then sets an `ETag` for the edited body, so a client that already has that body can still get a 304.

#### Options

| Option | Default | Effect |
| --- | --- | --- |
| `preserveHost` | `false` | Send the client's `Host` header instead of the target's. |
| `stripPrefix` | `false` | Send the path without the handler's prefix. |
| `timeout` | `30000` | Milliseconds to wait for the complete response. |
| `insecure` | `false` | Accept any TLS certificate, such as a self-signed one. |

```javascript
await forward("https://localhost:8443", req, { insecure: true, timeout: 5000 });
```

`forward` buffers the whole response, and its body can be at most 10 MB as sent by the server (before any decompression). It throws a `BadGatewayError` (502) if the body is larger, or if the connection closes before the response is complete.

#### Headers

`X-Forwarded-Host` and `X-Forwarded-Proto` are added to describe the original request, unless it already has them. Keycloak uses them to build its public URLs when it runs with `KC_PROXY_HEADERS=xforwarded`.

Either header can list several values, one for each proxy on the way, so adding another doesn't replace the client's. To replace one, filter the old value out first:

```javascript
await forward("http://keycloak:8080", {
  ...req,
  headers: [
    ...req.headers.filter(([name]) => name.toLowerCase() !== "x-forwarded-host"),
    ["x-forwarded-host", "sso.example.com"],
  ],
});
```

Headers that only apply to one connection, such as `Connection` and `Transfer-Encoding`, are removed in both directions, and `Content-Length` is recalculated. The client's `Connection` header can't remove headers that your handler adds or changes. When a `HEAD` request is forwarded as `HEAD`, the response keeps the server's `Content-Length`, and none is added if the server didn't send one. Headers in [`WTT_EXCLUDE_HEADERS`](./configuration.md) aren't forwarded, because handlers never see them.

If a header that can only have one value, such as `Authorization`, `Host` or `Origin`, is in the list twice, only the last one is sent. So `[...req.headers, ["authorization", "Bearer new"]]` replaces the client's value.

#### Redirects and errors

Redirects are returned to the client, not followed, and `Location` isn't changed. A `4xx` or `5xx` response is returned like any other. `forward` only throws when there is no usable response:

- `BadGatewayError` (502): the server can't be reached, its certificate isn't trusted, or the connection breaks.
- `GatewayTimeoutError` (504): the response isn't complete within `timeout`.

If you don't catch them, the client gets that status, with the reason in the body. The reason includes the server's address, so catch the error to hide it.

As with other promises, `await` every `forward()`. `wtt` doesn't wait for one you don't: the request is still sent and recorded, but what your handler does with the response later may not be saved. A failure is then only visible on the Outbound entry, or in the server log if you handled the call with `.then()` without `.catch()`.

```javascript
try {
  Object.assign(resp, await forward("http://localhost:8080"));
} catch (error) {
  if (!(error instanceof BadGatewayError)) throw error;
  resp.status = 503;
  resp.body = "The backend is down";
}
```

If a handler throws after assigning a forwarded response to `resp`, the error replaces its body, and headers that describe that body (such as `Content-Type`, `Content-Encoding` and `ETag`) are removed. So are its caching headers (`Cache-Control`, `Expires`, `Age`, `Pragma`, `CDN-Cache-Control` and `Surrogate-Control`), so that the error isn't cached as the server's response would be. `Vary` is kept. If you didn't set `resp.body_raw`, caching headers you set are kept. `Content-Encoding` and `Content-Length` are removed from every error response, even if you copied only the headers. **Other headers are still sent, including the server's `Set-Cookie`.** To send none of them, set `resp.headers = []` before throwing, or check the response before assigning it to `resp`.

An invalid argument, such as an object for `headers`, is an ordinary error: the client gets a 500, and the message is shown on the handler execution.

#### Limits

- **Don't forward to `wtt` itself** in a way that matches the same handler again. Nothing detects the loop.
- Responses are buffered, so endless streams (such as server-sent events) end in a timeout. WebSockets aren't supported.
- Request bodies over 1 MB (`WTT_MAX_BODY_SIZE`) are rejected with a 413 before any handler runs. The limit applies both as sent and once decoded.
- Query strings are re-encoded: `%20` becomes `+`, and `?flag` becomes `?flag=`. A signature over the exact URL won't match.
- A compressed request body (`gzip`, `deflate`, `br` or `zstd`) is decoded when `wtt` receives it, over HTTP/1.1 and HTTP/2, so it's forwarded uncompressed, without its `Content-Encoding`. The header is kept if your handler passes on the bytes as sent (`body: ctx.requestEvent.request_body_encoded`) or replaces the body with one in that encoding, or if `wtt` couldn't decode the body (it's then forwarded as sent).
- Over HTTP/1.1, some response headers are added or completed: `X-Powered-By`, an `ETag` if there is none, a `Content-Type` if there is none, and `; charset=utf-8` on text and JSON types without a charset. The status message isn't passed on.
- HTTP/2 has no statuses above 599. If the server sends one to an HTTP/2 client, the client gets a 500.

## JWT Authentication

If your handler is configured with JWT verification, use the `jwt` utilities:

```javascript
// Check if JWT is valid
if (jwt.isJWTVerified()) {
  console.log("JWT is valid");
} else {
  console.log("JWT verification failed:", jwt.getJWTError());
}

// Get JWT details
console.log("Algorithm:", jwt.getJWTAlgorithm());
console.log("Key ID:", jwt.getJWTKeyId());

// Require valid JWT (throws error if invalid)
try {
  jwt.requireJWTVerification();
  // Continue processing...
} catch (error) {
  // JWT verification failed
}
```

## Client certificates (mTLS)

If your handler has a **Client certificate CA** configured (one or more PEM CA certificates, under "Advanced fields"), `wtt` checks the request's client certificate against it before your code runs. Your code decides what to do with the result; nothing is rejected automatically. This needs [mutual TLS](./tls.md) to be on (`WTT_WEBHOOK_MTLS_ENABLED=true`); the handler form warns you if it isn't.

```javascript
// Require a certificate signed by this handler's CA (throws ForbiddenError, 403, otherwise)
clientCert.requireClientCertVerification();

// Or check it yourself
if (clientCert.isClientCertVerified()) {
  console.log("Client:", ctx.clientCertVerification.subject);
} else {
  console.log("Not verified:", clientCert.getClientCertError());
}
```

`ctx.clientCertVerification` is `null` when the handler has no CA. Otherwise it is:

```json
{
  "isValid": true,
  "subject": "CN=good-client",
  "issuer": "CN=WTT Test CA",
  "fingerprint256": "41:D8:A6:…",
  "serialNumber": "2C1F…",
  "valid_from": "Dec 21 06:30:57 2026 GMT",
  "valid_to": "Dec 18 06:30:57 2036 GMT"
}
```

The check passes when the certificate chains to a certificate in the handler's CA, through any intermediates the client sent, and every certificate on the path is within its validity dates. If the client certificate has an extended key usage, it must include `clientAuth`. A CA entry that issues a certificate must be a CA (`basicConstraints` CA:TRUE). A CA entry can also be the client's own certificate, to pin it, and a pinned certificate needn't be a CA. When it fails, `isValid` is `false` and `error` says why, for example:

- `Not an HTTPS request: client certificates are only available on the HTTPS port`
- `mTLS is not enabled on the server (set WTT_WEBHOOK_MTLS_ENABLED=true)`
- `No client certificate presented`
- `Client certificate is not signed by a CA trusted by this handler`
- `Client certificate has expired (valid to …)`
- `Client certificate is not valid for client authentication (extendedKeyUsage lacks clientAuth, …)`
- `CA certificate is not a certificate authority (…)`

Each handler in a chain checks against its own CA. This is separate from the connection-level result in `ctx.requestEvent.tls_info.authorized`, which uses `WTT_WEBHOOK_MTLS_CA_PATH`. Per-handler results aren't shown in the dashboard; `console.log` them to see them in the execution output.

## Error Handling

Throw HTTP errors to stop processing and return error responses:

```javascript
// Validate request
const data = JSON.parse(atob(req.body ?? "") || "{}");
if (!data.email) {
  throw new BadRequestError("Email is required");
}

// Check authorization
if (!isAuthorized(req)) {
  throw new UnauthorizedError("Invalid credentials");
}

// Validate permissions
if (!hasPermission(req)) {
  throw new ForbiddenError("Insufficient permissions");
}

// Handle not found
if (!resource) {
  throw new NotFoundError("Resource not found");
}

// Handle validation errors
if (!isValidData(data)) {
  throw new UnprocessableEntityError("Invalid data format");
}

// Handle rate limiting
if (rateLimitExceeded(req)) {
  throw new TooManyRequestsError("Rate limit exceeded");
}

// Handle server errors
if (serverError) {
  throw new InternalServerError("Server error occurred");
}
```

### Available Error Classes

#### HTTP Status Errors

These errors set the HTTP response status code and stop handler processing:

- `BadRequestError` (400) - Invalid request
- `UnauthorizedError` (401) - Authentication required
- `ForbiddenError` (403) - Insufficient permissions
- `NotFoundError` (404) - Resource not found
- `MethodNotAllowedError` (405) - HTTP method not allowed
- `PayloadTooLargeError` (413) - Request payload too large
- `UnsupportedMediaTypeError` (415) - Unsupported content type
- `UnprocessableEntityError` (422) - Validation failed
- `TooManyRequestsError` (429) - Rate limit exceeded
- `InternalServerError` (500) - Server error
- `NotImplementedError` (501) - Feature not implemented
- `BadGatewayError` (502) - Upstream server unreachable
- `ServiceUnavailableError` (503) - Service unavailable
- `GatewayTimeoutError` (504) - Gateway timeout

#### Socket Control Error

- `AbortSocketError` - Immediately terminates the socket connection without sending any HTTP response

### Aborting Socket Connections

For advanced testing scenarios where you need to simulate a server that closes the connection without sending a response, use `AbortSocketError`:

```javascript
// Abort the connection immediately without sending any response
throw new AbortSocketError("Connection terminated");

// Conditional abort based on request
if (req.headers.find(([k]) => k.toLowerCase() === 'x-trigger-abort')) {
  throw new AbortSocketError("Triggered by header");
}
```

This is useful for testing client behavior with:
- Server crashes or unexpected disconnections
- Network failures
- Connection timeouts
- Client retry logic

## Handler Modules

A handler can be written as an ES module. Instead of running its code directly, WTT calls the `handle` function it exports, and it can import code from other handlers.

```typescript
import { requireApiKey } from "@handlers/auth-helpers";

export async function handle(
  req: HandlerRequest,
  resp: HandlerResponse,
  ctx: Context,
  locals: Record<string, any>,
) {
  requireApiKey(req);
  resp.status = 200;
  resp.body = { ok: true };
}
```

### Scripts and modules

Handler code with a top-level `import` or `export` is a module. Anything else is a script and runs exactly as before, so existing handlers don't change. (Mentions of `import` in strings or comments, type-only imports, and dynamic `import()` don't make a module.) A script can still use `await import("@handlers/<module name>")`, and doesn't need a `handle` function.

### The `handle` function

A module attached to a route must export a function called `handle`. It's called with `req`, `resp`, `ctx` and `locals`, the same objects as the globals of the same names (`req` and `ctx` are read-only). Change `resp` to set the response, as in a script; what `handle` returns is ignored. `handle` can be `async`.

All the other globals (`shared`, `console`, `sleep`, `forward`, `jwt`, `clientCert`, `files`, `parseMultipart`, `_`, `btoa`, `atob` and the error classes) work inside modules too, including in modules you import, and so do `req`, `resp`, `ctx` and `locals`.

If a module with a route has no `handle` export, its top-level code still runs, then the execution fails with "Handler module attached to a route must export a handle function".

### Importing other handlers

Every handler has a **module name**, and other handlers import it as `@handlers/<module name>`:

```typescript
import { requireApiKey, currentUser } from "@handlers/auth-helpers";
import * as layout from "@handlers/layout";

// Dynamic import works too, in modules and in scripts
const { render } = await import("@handlers/templates");
```

- A new handler's module name is filled in from its name ("Auth helpers" becomes `auth-helpers`). If that name is taken and you haven't edited it, a number is added when you save (`auth-helpers-2`). You can change it; it must be unique and use only lowercase letters, numbers, `-` and `_`. Renaming a handler doesn't change its module name.
- Only `@handlers/...` can be imported. Anything else, such as `node:fs`, a package name, a relative path or a URL, fails with "Only handler modules can be imported (@handlers/<name>)".
- Importing an unknown name fails with "No handler module named 'x'". A syntax error or a throw in an imported module's top-level code fails the importing handler, with the module's name in the message. Error classes like `UnauthorizedError` thrown from an imported module keep their status code.
- Only modules can be imported. Importing a script fails with "Handler 'x' is a script, not a module; add an export to import it", without running it. A script therefore can't be imported by the modules it loads either.
- Import cycles work as in any ES modules.
- Importing a handler that has a route only loads its exports; its `handle` isn't called.
- Imports are resolved when a request runs, not when you save. Deleting or renaming a module that other handlers import isn't blocked, and those handlers fail until you fix the import.

In the dashboard's code editor, imported functions autocomplete and type-check, and an unknown `@handlers/...` name is underlined.

### Module-only handlers

Leave **Method** and **Path** empty for a handler that never runs for requests and only holds code for other handlers to import, such as shared auth checks or a response layout. Method and path must be both set or both empty. These handlers are marked "Module only" in the handler list.

```typescript
// Module name: auth-helpers (no method or path)
export function requireApiKey(request: HandlerRequest) {
  const key = request.headers.find(
    ([name]) => name.toLowerCase() === "x-api-key",
  )?.[1];
  if (key !== "secret") {
    throw new UnauthorizedError("Missing or wrong x-api-key");
  }
}
```

### Module lifetime

Each execution loads its handler and everything it imports afresh. Top-level code in every module runs again for each request, and module-level variables don't carry over from one request to the next. Use `shared` for state that should last between requests.

## Handler Configuration

### Module name

The name other handlers import this handler by: `@handlers/<module name>`. See [Handler Modules](#handler-modules).

### Method and path

Both are optional, but must be set together. A handler with neither is a [module-only handler](#module-only-handlers).

### Path Matching

Handlers support Express.js-style path patterns with parameter extraction:

```javascript
// Exact match
"/api/webhook"

// Single parameter
"/api/users/:id"

// Multiple parameters
"/api/users/:userId/posts/:postId"

// Parameters with separators
"/flights/:from-:to"           // matches /flights/LAX-SFO
"/files/:name.:ext"            // matches /files/document.pdf

// Nested parameters
"/api/v:version/users/:userId/posts/:postId/comments/:commentId"

// Parameters with underscores
"/users/:user_id/posts/:post_id"
```

#### Parameter Features

- **Automatic URL decoding**: Parameters are automatically decoded (e.g., `hello%20world` becomes `hello world`)
- **String type**: All parameters are strings, regardless of numeric content
- **Special characters**: Supports underscores, hyphens, and dots in parameter values
- **Access via `req.params`**: Parameters are available as properties on the `req.params` object

```javascript
// Handler for /users/:id/profile
console.log(req.params.id); // Extracted parameter value

// Handler for /api/v:version/users/:userId
console.log(req.params.version); // API version
console.log(req.params.userId);  // User ID

// Parameter validation example
const orderId = req.params.orderId;
if (!/^\d+$/.test(orderId)) {
  throw new BadRequestError("Order ID must be numeric");
}
```

### Method Matching

- Specific methods: `GET`, `POST`, `PUT`, `DELETE`, `OPTIONS`, `HEAD`, `PATCH`
- All methods: `*`

Methods are case-sensitive: a `GET` handler doesn't run for `get`. `GET` handlers also run for `HEAD` requests.

`wtt` records requests with other methods too, such as `PROPFIND` or a custom method sent over HTTP/2. Only `*` handlers run for those, and `req.method` (and `ctx.requestEvent.request_method`) holds the method exactly as the client sent it. `forward()` can only send the methods above, so a `*` handler that forwards such a request without changing `method` throws.

### JWT Configuration

Configure JWT verification by setting:
- **JKU (JSON Web Key Set URL)**: URL to fetch public keys
- **JWKS (JSON Web Key Set)**: Inline JSON with public keys

### Client Certificate CA

Set **Client certificate CA** to one or more PEM CA certificates to check the request's client certificate against. See [Client certificates (mTLS)](#client-certificates-mtls).

## Example Handlers

### Basic Response Handler

```javascript
// Set custom response
resp.status = 200;
resp.headers.push(["Content-Type", "application/json"]);
resp.body = {
  message: "Hello from WTT!",
  timestamp: new Date().toISOString(),
  method: req.method,
  url: req.url
};
```

### Request Validation Handler

```javascript
// Validate JSON payload
if (req.method === "POST") {
  if (!req.body) {
    throw new BadRequestError("Request body is required");
  }
  
  let data;
  try {
    data = JSON.parse(atob(req.body));
  } catch {
    throw new BadRequestError("Request body must be JSON");
  }

  if (!data.email || !data.name) {
    throw new UnprocessableEntityError("Email and name are required");
  }
  
  // Store validated data for next handler
  locals.validatedData = data;
}
```

### Artificially Delayed Response Handler

```javascript
await sleep(1000); // wait 1 second
resp.status = 200;
```

### Reverse Proxy Handler

Forwards everything under `/auth` to Keycloak, so you can inspect a login flow. Set the handler's method to `*` and its path to `/auth`.

```javascript
const forwardResponse = await forward("http://keycloak:8080", {
  ...req,
  headers: [...req.headers, ["x-forwarded-by", "webhook-testing-tool"]],
});

Object.assign(resp, forwardResponse);
```

### Rate Limiting Handler

```javascript
// Simple rate limiting using shared state
const clientIP = req.headers.find(([key]) => 
  key.toLowerCase() === 'x-forwarded-for'
)?.[1] || 'unknown';

shared.rateLimits = shared.rateLimits || {};
shared.rateLimits[clientIP] = shared.rateLimits[clientIP] || { count: 0, lastReset: Date.now() };

const rateLimit = shared.rateLimits[clientIP];
const now = Date.now();
const windowMs = 60 * 1000; // 1 minute window

// Reset counter if window has passed
if (now - rateLimit.lastReset > windowMs) {
  rateLimit.count = 0;
  rateLimit.lastReset = now;
}

rateLimit.count++;

if (rateLimit.count > 10) {
  throw new TooManyRequestsError("Rate limit exceeded: max 10 requests per minute");
}

console.log(`Request ${rateLimit.count}/10 from ${clientIP}`);
```

### JWT Authentication Handler

```javascript
// Require valid JWT
jwt.requireJWTVerification();

// Extract user info from JWT payload
const userId = ctx.jwtVerification.payload?.sub;
const userRole = ctx.jwtVerification.payload?.role;

if (!userId) {
  throw new UnauthorizedError("User ID not found in JWT");
}

// Store user context for subsequent handlers
locals.currentUser = {
  id: userId,
  role: userRole,
  algorithm: jwt.getJWTAlgorithm(),
  keyId: jwt.getJWTKeyId()
};

console.log(`Authenticated user: ${userId} with role: ${userRole}`);
```

### Request Logging Handler

```javascript
// Log request details
console.log(`${req.method} ${req.url}`);
console.log("Headers:", req.headers.length);
console.log("Query params:", req.query.length);

// Log to shared state for analytics
shared.requestLog = shared.requestLog || [];
shared.requestLog.push({
  timestamp: new Date().toISOString(),
  method: req.method,
  url: req.url,
  userAgent: req.headers.find(([key]) => 
    key.toLowerCase() === 'user-agent'
  )?.[1] || 'unknown'
});

// Keep only last 100 requests
if (shared.requestLog.length > 100) {
  shared.requestLog = shared.requestLog.slice(-100);
}
```

### Parameter Handling Handler

```javascript
// Handler for /api/v:version/users/:userId/posts/:postId
// Demonstrates parameter extraction and validation

// Extract all parameters
const { version, userId, postId } = req.params;

// Validate API version
if (!["1", "2"].includes(version)) {
  throw new BadRequestError("Unsupported API version");
}

// Validate user ID format
if (!/^user_\d+$/.test(userId)) {
  throw new BadRequestError("Invalid user ID format");
}

// Validate post ID is numeric
if (!/^\d+$/.test(postId)) {
  throw new BadRequestError("Post ID must be numeric");
}

// Store extracted data in locals for other handlers
locals.apiVersion = version;
locals.userId = userId;
locals.postId = parseInt(postId);

// Build response
resp.body = {
  api_version: version,
  user_id: userId,
  post_id: parseInt(postId),
  resource_path: `/api/v${version}/users/${userId}/posts/${postId}`
};
```

### Binary Response Handler

```javascript
// Return a small PNG image
resp.status = 200;
resp.headers.push(["Content-Type", "image/png"]);
resp.body_raw = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";

// Return PDF content
resp.status = 200;
resp.headers.push(["Content-Type", "application/pdf"]);
resp.headers.push(["Content-Disposition", "attachment; filename=\"document.pdf\""]);
resp.body_raw = "JVBERi0xLjQKJcOkw7zDssO..."; // Base64 encoded PDF content
```