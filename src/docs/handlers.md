# Handler Documentation

Handlers are Typescript functions that process incoming HTTP requests in the Webhook Testing Tool. They execute in a secure, sandboxed environment and can modify responses, validate data, and maintain state.

## How Handlers Work

### Execution Environment

Handlers are transpiled from Typescript and executed in a sandboxed context with a limited set of global objects available. They can:

1. Read request data from the `req` global object.
2. Modify the HTTP response that will be sent to the client with the `resp` global object.
3. Access request-local state in `locals` or globally shared state in `shared`.
4. Access additional execution context from `ctx`.
5. Use a collection of utilities like `sleep`, `jwt`, and `console`.
6. Use the es-toolkit library as `_`.

### Handler Chains

All handlers that match an incoming request are executed in order. You can use this to create "middleware" handlers that encapsulate shared logic like:

- Authentication/authorization
- Logging
- Setting custom headers (e.g. CORS)

Handlers for one request run one at a time: the next one starts only when the previous one has finished, including anything it awaits. Handlers for different requests can run at the same time.

Aside from mutating the `resp` object, handlers can share internal state with each other via the `locals` object.

## Available Global Objects

### Request Object (`req`)

The request object contains incoming HTTP request data and is **read-only**.

```javascript
// Access request method
console.log(req.method); // "GET", "POST", etc.

// Access full URL
console.log(req.url); // "https://example.com/api/webhook?param=value"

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

// Access request body
console.log(req.body);

// Access route parameters (when using parameterized paths)
console.log(req.params.id);     // For path "/users/:id"
console.log(req.params.userId); // For path "/users/:userId/posts/:postId"
```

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

Handler code is automatically wrapped in an `async` function, so you can use top-level `await` in the handler body.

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
- `_.isError` and `_.isPromise`, like `instanceof Error` and `instanceof Promise`, return `false` for errors and promises that WTT creates, such as `BadRequestError` and the result of `sleep()`. To check for these errors, use `e instanceof BadRequestError` (or another specific error class), or `e instanceof HandlerError` for any of the HTTP errors.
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
if (!req.body || !req.body.email) {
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
if (!isValidData(req.body)) {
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

## Handler Configuration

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

- Specific methods: `GET`, `POST`, `PUT`, `DELETE`, etc.
- All methods: `*`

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
  
  if (!req.body.email || !req.body.name) {
    throw new UnprocessableEntityError("Email and name are required");
  }
  
  // Store validated data for next handler
  locals.validatedData = req.body;
}
```

### Artificially Delayed Response Handler

```javascript
await sleep(1000); // wait 1 second
resp.status = 200;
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