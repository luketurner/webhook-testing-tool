import "@/server-only";

import { dbController } from "@/db/controller";
import { handlerController } from "@/handlers/controller";
import { handlerRuntimeController } from "@/handler-runtime/controller";
import { requestEventController } from "@/request-events/controller";
import { handlerExecutionController } from "@/handler-executions/controller";
import { authController } from "@/auth/controller";
import { oauthController } from "@/auth/oauth-controller";
import { wellKnownController } from "@/auth/well-known-controller";
import { oauthConsentsController } from "@/auth/oauth-consents-controller";
import { mcpController } from "@/mcp/controller";
import { tcpConnectionController } from "@/tcp-connections/controller";
import { tcpHandlerController } from "@/tcp-handlers/controller";
import { tcpHandlerExecutionController } from "@/tcp-handler-executions/controller";
import { emailController } from "@/emails/controller";
import { fileController } from "@/files/controller";
import { userManagementController } from "@/user-management/controller";
import { withAuth } from "@/auth/middleware";
import { getRequestEventBySharedId } from "@/request-events/model";
import { appEvents, type EmailEvent, type FileEvent } from "@/db/events";
import { requestEventMetaSchema } from "@/request-events/schema";
import type { BunRequest } from "bun";
import {
  DEV,
  ADMIN_PORT,
  WEBHOOK_PORT,
  WEBHOOK_SSL_PORT,
  WEBHOOK_SSL_ENABLED,
  WEBHOOK_H2_ENABLED,
  WEBHOOK_MTLS_ENABLED,
  DASHBOARD_SSL_ENABLED,
  SSL_CERT_PATH,
  SSL_KEY_PATH,
  TCP_PORT,
  PUBLIC_WEBHOOK_PORT,
  PUBLIC_WEBHOOK_SSL_PORT,
  PUBLIC_TCP_PORT,
  SMTP_ENABLED,
  SMTP_PORT,
  PUBLIC_SMTP_PORT,
  SMTP_DOMAINS,
  SMTP_MAX_SIZE,
  MAX_FILE_SIZE,
} from "@/config";
import indexPage from "./index.html";
import { manualPages } from "@/docs";
import { renderManualPage } from "@/docs/render";

export const startDashboardServer = () =>
  Bun.serve({
    port: ADMIN_PORT,
    development: DEV && {
      hmr: true,
      console: true,
    },

    tls: DASHBOARD_SSL_ENABLED
      ? {
          key: Bun.file(SSL_KEY_PATH),
          cert: Bun.file(SSL_CERT_PATH),
        }
      : undefined,

    routes: {
      "/": indexPage,

      // auth routes (no auth required)
      ...authController,

      // OAuth provider endpoints + discovery documents (own auth; no session)
      ...oauthController,
      ...wellKnownController,

      // MCP server (OAuth bearer token auth, not session auth)
      ...mcpController,

      // public shared request endpoint (no auth required)
      "/api/shared/:sharedId": (req) => {
        const request = getRequestEventBySharedId(req.params.sharedId);

        if (!request) {
          return new Response(null, { status: 404 });
        }

        // Return request without handler executions for security
        return Response.json(request);
      },

      // protected api routes
      ...buildController(requestEventController),
      ...buildController(handlerController),
      ...buildController(handlerExecutionController),
      ...buildController(handlerRuntimeController),
      ...buildController(dbController),
      ...buildController(tcpConnectionController),
      ...buildController(tcpHandlerController),
      ...buildController(tcpHandlerExecutionController),
      ...buildController(emailController),
      ...buildController(fileController),
      ...buildController(userManagementController),
      ...buildController(oauthConsentsController),
      ...buildController({
        "/api/config": {
          GET: () => {
            return Response.json({
              webhookPort: WEBHOOK_PORT,
              webhookSslPort: WEBHOOK_SSL_PORT,
              webhookSslEnabled: WEBHOOK_SSL_ENABLED,
              webhookH2Enabled: WEBHOOK_H2_ENABLED,
              webhookMtlsEnabled:
                WEBHOOK_MTLS_ENABLED &&
                (WEBHOOK_SSL_ENABLED || WEBHOOK_H2_ENABLED),
              tcpPort: TCP_PORT,
              publicWebhookPort: PUBLIC_WEBHOOK_PORT,
              publicWebhookSslPort: PUBLIC_WEBHOOK_SSL_PORT,
              publicTcpPort: PUBLIC_TCP_PORT,
              smtpEnabled: SMTP_ENABLED,
              smtpPort: SMTP_PORT,
              publicSmtpPort: PUBLIC_SMTP_PORT,
              smtpDomains: SMTP_DOMAINS,
              smtpMaxSize: SMTP_MAX_SIZE,
              maxFileSize: MAX_FILE_SIZE,
            });
          },
        },
      }),

      // SSE endpoint
      "/api/events/stream": withAuth(sseEndpoint),

      // Manual pages endpoint
      "/api/manual/:pageName": async (req) => {
        const pageName = req.params.pageName;
        const pagePath = manualPages[pageName];
        if (!pagePath) return new Response(null, { status: 404 });
        try {
          const html = await renderManualPage(await Bun.file(pagePath).text());
          return new Response(html, {
            headers: { "Content-Type": "text/html" },
          });
        } catch (error) {
          console.error(`Failed to load manual page: ${pageName}`, error);
          return new Response(null, { status: 500 });
        }
      },

      // Manual pages list endpoint
      "/api/manual": async () => {
        return Response.json(Object.keys(manualPages));
      },

      "/*": new Response(null, { status: 404 }),
    },
    // error() {},
  });

export type ControllerMethod = (
  req: Request,
  server: Bun.Server<undefined>,
) => Response | Promise<Response>;
export type Controller = Record<
  string,
  ControllerMethod | Record<string, ControllerMethod>
>;

function buildControllerMethod(controller: ControllerMethod): ControllerMethod {
  return withAuth(controller);
}

function buildController(controller: Controller): Controller {
  const result: Controller = {};

  for (const [k, v] of Object.entries(controller)) {
    if (typeof v === "function") {
      result[k] = buildControllerMethod(v);
    } else {
      const nested: Record<string, ControllerMethod> = {};
      for (const [k2, v2] of Object.entries(v)) {
        nested[k2] = buildControllerMethod(v2);
      }
      result[k] = nested;
    }
  }

  return result;
}

function sseEndpoint(req: BunRequest, server: Bun.Server<undefined>) {
  let cleanup: (() => void) | null = null;

  server.timeout(req, 0);

  const stream = new ReadableStream({
    start(controller) {
      try {
        // Send initial connection message
        controller.enqueue(
          `data: ${JSON.stringify({ type: "connected" })}\n\n`,
        );

        // Set up event listeners
        const onRequestCreated = (event: any) => {
          try {
            controller.enqueue(
              `data: ${JSON.stringify({
                type: "request:created",
                payload: requestEventMetaSchema.parse(event),
              })}\n\n`,
            );
          } catch (error) {
            console.error("Error sending request:created event:", error);
          }
        };

        const onRequestUpdated = (event: any) => {
          try {
            controller.enqueue(
              `data: ${JSON.stringify({
                type: "request:updated",
                payload: requestEventMetaSchema.parse(event),
              })}\n\n`,
            );
          } catch (error) {
            console.error("Error sending request:updated event:", error);
          }
        };

        const onTcpConnectionEvent = (data: { action: string; id: string }) => {
          try {
            controller.enqueue(
              `data: ${JSON.stringify({
                type: `tcp_connection:${data.action}`,
                payload: { id: data.id },
              })}\n\n`,
            );
          } catch (error) {
            console.error(
              `Error sending tcp_connection:${data.action} event:`,
              error,
            );
          }
        };

        const onEmailEvent = ({ action, id }: EmailEvent) => {
          try {
            controller.enqueue(
              `data: ${JSON.stringify({
                type: `email:${action}`,
                payload: { id },
              })}\n\n`,
            );
          } catch (error) {
            console.error(`Error sending email:${action} event:`, error);
          }
        };

        const onFileEvent = ({ action, path }: FileEvent) => {
          try {
            controller.enqueue(
              `data: ${JSON.stringify({
                type: `file:${action}`,
                payload: { path },
              })}\n\n`,
            );
          } catch (error) {
            console.error(`Error sending file:${action} event:`, error);
          }
        };

        appEvents.on("request:created", onRequestCreated);
        appEvents.on("request:updated", onRequestUpdated);
        appEvents.on("tcp_connection", onTcpConnectionEvent);
        appEvents.on("email", onEmailEvent);
        appEvents.on("file", onFileEvent);

        // Keep-alive ping every 30 seconds
        const keepAlive = setInterval(() => {
          try {
            controller.enqueue(`data: ${JSON.stringify({ type: "ping" })}\n\n`);
          } catch (error) {
            console.error("Error sending ping:", error);
            clearInterval(keepAlive);
          }
        }, 30000);

        // Store cleanup function
        cleanup = () => {
          clearInterval(keepAlive);
          appEvents.off("request:created", onRequestCreated);
          appEvents.off("request:updated", onRequestUpdated);
          appEvents.off("tcp_connection", onTcpConnectionEvent);
          appEvents.off("email", onEmailEvent);
          appEvents.off("file", onFileEvent);
        };
      } catch (error) {
        console.error("Error setting up SSE stream:", error);
        controller.error(error);
      }
    },
    cancel() {
      // Called when the stream is cancelled (e.g., client disconnects)
      if (cleanup) {
        cleanup();
        cleanup = null;
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "Cache-Control",
    },
  });
}
