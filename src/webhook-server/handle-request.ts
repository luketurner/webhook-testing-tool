import "@/server-only";
import Router from "router";

import { getAllHandlers } from "@/handlers/model";
import type { RequestEvent } from "@/request-events/schema";
import { now } from "@/util/datetime";
import { runInNewContext } from "vm";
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
} from "@/shared-state/live";
import {
  verifyClientCertificate,
  type ClientCertVerificationResult,
} from "@/util/client-cert-verification";
import { isBlank } from "@/util/pem";
import { Transpiler } from "bun";

type NextFunction = (error?: Error) => void;

const SCRIPT_ERROR_MESSAGE =
  "Error running responder script. See application logs for more details.";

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
    router[handler.method === "*" ? "use" : handler.method.toLowerCase()](
      handler.path,
      async (
        req: HandlerRequest,
        resp: HandlerResponse,
        next: NextFunction,
      ) => {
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
        createHandlerExecution(handlerExecution);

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

          const transpiler = new Transpiler({ loader: "ts" });
          const code = transpiler.transformSync(handler.code);

          // Wrap the code in an async function to support await
          const wrappedCode = `(async () => { ${code} })()`;

          try {
            await runInNewContext(wrappedCode, {
              req: deepFreeze(req),
              resp,
              locals,
              ctx: deepFreeze(ctx),
              console: captureConsole,
              jwt: jwtUtils,
              clientCert: clientCertUtils,
              shared: shared.data,
              sleep,
              btoa,
              atob,
              ...HandlerErrors,
            });
          } finally {
            const unsavedKeys = shared.save();
            if (unsavedKeys.length > 0) {
              consoleOutput.push(unsavedKeysWarning(unsavedKeys));
            }
          }
          // Update to success status with captured data
          updateHandlerExecution({
            id: executionId,
            status: "success",
            response_data: JSON.stringify(resp),
            locals_data: JSON.stringify(locals),
            console_output:
              consoleOutput.length > 0 ? consoleOutput.join("\n") : null,
          });
          next();
        } catch (e) {
          console.error("Error running script", e);

          // AIDEV-NOTE: AbortSocketError requires special handling - it aborts the socket without sending a response
          // Since this is deliberately thrown by the user, it's not actually an execution failure.
          if (isAbortSocketError(e)) {
            // Update execution record to show socket was aborted
            updateHandlerExecution({
              id: executionId,
              status: "success",
              response_data: null,
              locals_data: JSON.stringify(locals),
              console_output:
                consoleOutput.length > 0 ? consoleOutput.join("\n") : null,
            });
            // Pass the error to the next handler to propagate the abort
            next(e);
          } else if (isHandlerError(e)) {
            resp.status = e.statusCode;
            resp.body = {
              error: e.message,
            };

            // Note -- handler errors are deliberately thrown by the user to cause a certain HTTP status code.
            // So, they are not actually an "execution failure", which is why the status should be successful.
            updateHandlerExecution({
              id: executionId,
              status: "success",
              response_data: JSON.stringify(resp),
              locals_data: JSON.stringify(locals),
              console_output:
                consoleOutput.length > 0 ? consoleOutput.join("\n") : null,
            });
            next(e);
          } else {
            resp.status = 500;
            resp.body = {
              error: SCRIPT_ERROR_MESSAGE,
            };

            // Update to error status with error message and captured data
            updateHandlerExecution({
              id: executionId,
              status: "error",
              error_message: e instanceof Error ? e.message : String(e),
              response_data: JSON.stringify(resp),
              locals_data: JSON.stringify(locals),
              console_output:
                consoleOutput.length > 0 ? consoleOutput.join("\n") : null,
            });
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
