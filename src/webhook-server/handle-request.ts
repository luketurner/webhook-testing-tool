import "@/server-only";
import Router from "router";

import { getAllHandlers, getHandlerByModuleName } from "@/handlers/model";
import type { RequestEvent } from "@/request-events/schema";
import { now } from "@/util/datetime";
import { deepFreeze } from "@/util/object";
import { randomUUID } from "@/util/uuid";
import {
  createHandlerExecution,
  updateHandlerExecution,
} from "@/handler-executions/model";
import type { HandlerExecution } from "@/handler-executions/schema";
import {
  handlerResponseToRequestEvent,
  requestEventToHandlerRequest,
  type HandlerRequest,
  type HandlerResponse,
} from "./schema";
import { HandlerErrors, isHandlerError, isAbortSocketError } from "./errors";
import { parseAuthorizationHeader, isJWTAuth } from "@/util/authorization";
import { verifyJWT, type JWTVerificationResult } from "@/util/jwt-verification";
import {
  acquireSharedState,
  unsavedKeysWarning,
  type SharedStateLease,
} from "@/handler-runtime/shared-state/live";
import {
  verifyClientCertificate,
  type ClientCertVerificationResult,
} from "@/util/client-cert-verification";
import { isBlank } from "@/util/pem";
import { runHandlerCode } from "@/handler-runtime/run-handler-code";
import { createForward } from "./forward/forward";
import { createHandlerFiles } from "@/files/handler-api";
import { parseMultipart } from "@/files/parse-multipart";
import { BODY_HEADERS } from "./body-headers";

type NextFunction = (error?: Error) => void;

const SCRIPT_ERROR_MESSAGE =
  "Error running responder script. See application logs for more details.";

// Without these the error message couldn't be decoded.
const ENCODING_HEADERS: ReadonlySet<string> = new Set([
  "content-encoding",
  "content-length",
]);

/** Replaces whatever body the handler had prepared with an error message. */
function setErrorResponse(
  resp: HandlerResponse,
  status: number,
  message: string,
): void {
  resp.status = status;
  resp.body = { error: message };

  // AIDEV-NOTE: `body_raw` takes precedence over `body`, so a response assigned
  // from forward() would otherwise be sent with the error status.
  const dropped = resp.body_raw === undefined ? ENCODING_HEADERS : BODY_HEADERS;
  delete resp.body_raw;
  if (Array.isArray(resp.headers)) {
    resp.headers = resp.headers.filter(
      (header) => !dropped.has(String(header?.[0]).toLowerCase()),
    );
  }
}

// AIDEV-NOTE: The request can be deleted from the dashboard while its handlers
// run, which takes its executions with it. That must not change the response,
// so only log it.
function recordExecution(record: () => unknown): void {
  try {
    record();
  } catch (error) {
    console.error("Failed to record handler execution:", error);
  }
}

// AIDEV-NOTE: For recording a failure, where whatever the handler left behind
// may not convert to a string (BigInt, circular references).
function stringOrNull(stringify: () => string): string | null {
  try {
    return stringify();
  } catch {
    return null;
  }
}

async function performJWTVerification(
  req: HandlerRequest,
  handler: { jku?: string; jwks?: string },
): Promise<JWTVerificationResult | null> {
  // Only verify if handler has JWT configuration
  if (!handler.jku && !handler.jwks) {
    return null;
  }

  // Look for Authorization header
  const authHeader = req.headers.find(
    ([key]) => key.toLowerCase() === "authorization",
  )?.[1];

  if (!authHeader) {
    return {
      isValid: false,
      error: "No Authorization header found for JWT verification",
    };
  }

  // Parse the authorization header
  const parsedAuth = parseAuthorizationHeader(authHeader);

  // Check if it's a JWT
  if (!isJWTAuth(parsedAuth)) {
    return {
      isValid: false,
      error: "Authorization header does not contain a valid JWT",
    };
  }

  // Verify the JWT
  return await verifyJWT(parsedAuth, {
    jku: handler.jku,
    jwks: handler.jwks,
  });
}

function performClientCertVerification(
  requestEvent: RequestEvent,
  clientCertChain: Buffer[] | null | undefined,
  handler: { mtls_ca?: string | null },
): ClientCertVerificationResult | null {
  // Only verify if the handler has a client certificate CA configured
  if (isBlank(handler.mtls_ca)) return null;
  return verifyClientCertificate({
    tlsInfo: requestEvent.tls_info,
    chain: clientCertChain,
    caPem: handler.mtls_ca!,
  });
}

/** Methods are case-sensitive. GET handlers also answer HEAD requests. */
function handlesMethod(handlerMethod: string, method: string): boolean {
  return (
    handlerMethod === "*" ||
    handlerMethod === method ||
    (handlerMethod === "GET" && method === "HEAD")
  );
}

/** Per-connection data that isn't stored on the RequestEvent. */
export interface HandleRequestConnection {
  /** DER client certificate chain, leaf first (mTLS only). */
  clientCertChain?: Buffer[] | null;
}

export async function handleRequest(
  requestEvent: RequestEvent,
  connection: HandleRequestConnection = {},
): Promise<[Error | null, Partial<RequestEvent>]> {
  // Every handler running right now, for any request or TCP connection, gets the
  // same shared object
  const shared = acquireSharedState();
  try {
    return await runHandlers(requestEvent, connection, shared);
  } finally {
    shared.release();
  }
}

async function runHandlers(
  requestEvent: RequestEvent,
  connection: HandleRequestConnection,
  shared: SharedStateLease,
): Promise<[Error | null, Partial<RequestEvent>]> {
  const handlers = getAllHandlers();
  const router = Router();
  const locals: Record<string, unknown> = {};
  let executionOrder = 0;

  for (const handler of handlers) {
    // Module-only handlers are never run for a request, only imported
    const { method, path } = handler;
    if (!method || !path) continue;

    // AIDEV-NOTE: router.get() etc. ignore the method's case, so the method is
    // checked in the callback. router.all() matches the path the same way.
    router[method === "*" ? "use" : "all"](
      path,
      async (
        req: HandlerRequest,
        resp: HandlerResponse,
        next: NextFunction,
      ) => {
        if (!handlesMethod(method, req.method)) return next();

        const currentOrder = executionOrder++;
        const executionId = randomUUID();
        const timestamp = now();

        const handlerExecution: HandlerExecution = {
          id: executionId,
          handler_id: handler.id,
          request_event_id: requestEvent.id,
          order: currentOrder,
          timestamp,
          status: "running",
          error_message: null,
          response_data: null,
          locals_data: null,
          console_output: null,
        };

        // Create the execution record with "running" status
        recordExecution(() => createHandlerExecution(handlerExecution));

        const consoleOutput: string[] = [];

        try {
          // Perform JWT verification if configured
          const jwtVerification = await performJWTVerification(req, handler);

          // Check the client certificate against this handler's CA, if set
          const clientCertVerification = performClientCertVerification(
            requestEvent,
            connection.clientCertChain,
            handler,
          );

          const ctx = {
            requestEvent,
            jwtVerification,
            clientCertVerification,
          };

          const captureConsole = {
            log: (...args: unknown[]) => {
              consoleOutput.push(
                `[LOG] ${args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" ")}`,
              );
            },
            debug: (...args: unknown[]) => {
              consoleOutput.push(
                `[DEBUG] ${args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" ")}`,
              );
            },
            info: (...args: unknown[]) => {
              consoleOutput.push(
                `[INFO] ${args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" ")}`,
              );
            },
            warn: (...args: unknown[]) => {
              consoleOutput.push(
                `[WARN] ${args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" ")}`,
              );
            },
            error: (...args: unknown[]) => {
              consoleOutput.push(
                `[ERROR] ${args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" ")}`,
              );
            },
          };

          // Add JWT utility functions for handlers
          const jwtUtils = {
            isJWTVerified: () => jwtVerification?.isValid === true,
            getJWTError: () => jwtVerification?.error || null,
            getJWTAlgorithm: () => jwtVerification?.algorithm || null,
            getJWTKeyId: () => jwtVerification?.keyId || null,
            requireJWTVerification: () => {
              if (!jwtVerification) {
                throw new HandlerErrors.UnauthorizedError(
                  "JWT verification not configured for this handler",
                );
              }
              if (!jwtVerification.isValid) {
                throw new HandlerErrors.UnauthorizedError(
                  `JWT verification failed: ${jwtVerification.error}`,
                );
              }
            },
          };

          // Add client certificate (mTLS) utility functions for handlers
          const clientCertUtils = {
            isClientCertVerified: () =>
              clientCertVerification?.isValid === true,
            getClientCertError: () => clientCertVerification?.error || null,
            requireClientCertVerification: () => {
              if (!clientCertVerification) {
                throw new HandlerErrors.ForbiddenError(
                  "Client certificate verification not configured for this handler",
                );
              }
              if (!clientCertVerification.isValid) {
                throw new HandlerErrors.ForbiddenError(
                  `Client certificate verification failed: ${clientCertVerification.error}`,
                );
              }
            },
          };

          const sleep = (ms: number): Promise<void> => {
            return new Promise((resolve) => setTimeout(resolve, ms));
          };

          const handlerReq = deepFreeze(req);
          const handlerCtx = deepFreeze(ctx);

          try {
            await runHandlerCode(
              handler.code,
              {
                req: handlerReq,
                resp,
                locals,
                ctx: handlerCtx,
                console: captureConsole,
                jwt: jwtUtils,
                clientCert: clientCertUtils,
                shared: shared.data,
                sleep,
                forward: createForward(requestEvent, handlerReq),
                files: createHandlerFiles(resp),
                parseMultipart: (request: HandlerRequest = handlerReq) =>
                  parseMultipart(request),
                btoa,
                atob,
                ...HandlerErrors,
              },
              {
                moduleName: handler.module_name,
                loadModuleCode: (moduleName) =>
                  getHandlerByModuleName(moduleName)?.code ?? null,
                handleArgs: [handlerReq, resp, handlerCtx, locals],
                keepError: (e) => isHandlerError(e) || isAbortSocketError(e),
              },
            );
          } finally {
            const unsavedKeys = shared.save();
            if (unsavedKeys.length > 0) {
              consoleOutput.push(unsavedKeysWarning(unsavedKeys));
            }
          }
          // Serialized out here so that a value that can't be is the handler's
          // error, not a failure to record.
          const responseData = JSON.stringify(resp);
          const localsData = JSON.stringify(locals);

          // Update to success status with captured data
          recordExecution(() =>
            updateHandlerExecution({
              id: executionId,
              status: "success",
              response_data: responseData,
              locals_data: localsData,
              console_output:
                consoleOutput.length > 0 ? consoleOutput.join("\n") : null,
            }),
          );
          next();
        } catch (e) {
          console.error("Error running script", e);

          // AIDEV-NOTE: AbortSocketError requires special handling - it aborts the socket without sending a response
          // Since this is deliberately thrown by the user, it's not actually an execution failure.
          if (isAbortSocketError(e)) {
            // Update execution record to show socket was aborted
            recordExecution(() =>
              updateHandlerExecution({
                id: executionId,
                status: "success",
                response_data: null,
                locals_data: stringOrNull(() => JSON.stringify(locals)),
                console_output:
                  consoleOutput.length > 0 ? consoleOutput.join("\n") : null,
              }),
            );
            // Pass the error to the next handler to propagate the abort
            next(e);
          } else if (isHandlerError(e)) {
            setErrorResponse(resp, e.statusCode, e.message);

            // Note -- handler errors are deliberately thrown by the user to cause a certain HTTP status code.
            // So, they are not actually an "execution failure", which is why the status should be successful.
            recordExecution(() =>
              updateHandlerExecution({
                id: executionId,
                status: "success",
                response_data: stringOrNull(() => JSON.stringify(resp)),
                locals_data: stringOrNull(() => JSON.stringify(locals)),
                console_output:
                  consoleOutput.length > 0 ? consoleOutput.join("\n") : null,
              }),
            );
            next(e);
          } else {
            setErrorResponse(resp, 500, SCRIPT_ERROR_MESSAGE);

            // Update to error status with error message and captured data
            recordExecution(() =>
              updateHandlerExecution({
                id: executionId,
                status: "error",
                error_message: stringOrNull(() =>
                  String(e instanceof Error ? e.message : e),
                ),
                response_data: stringOrNull(() => JSON.stringify(resp)),
                locals_data: stringOrNull(() => JSON.stringify(locals)),
                console_output:
                  consoleOutput.length > 0 ? consoleOutput.join("\n") : null,
              }),
            );
            next(e);
          }
        }
      },
    );
  }
  const response: HandlerResponse = {
    headers: [],
    status: 200,
    statusMessage: null,
    body: null,
  };
  let error: Error | null = null;
  return new Promise((resolve) => {
    router(
      requestEventToHandlerRequest(requestEvent),
      response,
      (err?: Error) => {
        if (err) error = err;

        // AIDEV-NOTE: A throw from this callback would leave the promise
        // unsettled, so the request would hang and `shared` would never be released
        try {
          // AIDEV-NOTE: If resp.socket is set, include it in the response with a special marker
          // This allows the webhook server to write raw data directly to the socket
          const responseEvent = handlerResponseToRequestEvent(response);
          if (response.socket !== undefined) {
            (responseEvent as any)._socketRawData = response.socket;
          }

          resolve([error, responseEvent]);
        } catch (e) {
          console.error("Invalid handler response", e);
          resolve([
            // Keep an earlier error, so that a socket abort still happens
            error ?? (e as Error),
            handlerResponseToRequestEvent({
              headers: [],
              status: 500,
              statusMessage: null,
              body: { error: SCRIPT_ERROR_MESSAGE },
            }),
          ]);
        }
      },
    );
  });
}
