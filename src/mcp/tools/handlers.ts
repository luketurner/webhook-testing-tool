import "@/server-only";
import { z } from "zod/v4";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import {
  createHandler,
  deleteHandler,
  getAllHandlersMeta,
  getHandler,
  getNextHandlerOrder,
  updateHandler,
} from "@/handlers/model";
import { HTTP_METHODS } from "@/util/http";
import { parseUUID, randomUUID } from "@/util/uuid";
import { errorResult, jsonResult, textResult } from "../tool-response";
import { validateMtlsCa } from "@/handlers/mtls-ca";
import { normalizeHandlerInput } from "@/handlers/handler-input";
import type { Handler } from "@/handlers/schema";

const mtlsCaDescription =
  "PEM bundle of CA certificates to check the request's client certificate (mTLS) against; the result is ctx.clientCertVerification. Needs WTT_WEBHOOK_MTLS_ENABLED on the server.";

const methodSchema = z
  .enum(["*", ...HTTP_METHODS])
  .describe(
    "HTTP method the handler matches ('*' matches all methods). Leave out, with path, for a module-only handler.",
  );

const pathSchema = z
  .string()
  .describe(
    "URL path the handler matches, e.g. '/webhook' or '/*'. Leave out, with method, for a module-only handler that is never run for requests and only imported by other handlers.",
  );

const moduleNameSchema = z
  .string()
  .describe(
    "Name other handlers import this one by: import { x } from '@handlers/<module_name>'. Lowercase letters, numbers, - and _.",
  );

export function registerHandlerTools(server: McpServer) {
  server.registerTool(
    "list-handlers",
    {
      title: "List webhook handlers",
      description:
        "Returns metadata for all webhook handlers in execution order. Handler code is omitted; use get-handler to read it.",
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    () => jsonResult(getAllHandlersMeta()),
  );

  server.registerTool(
    "get-handler",
    {
      title: "Get webhook handler",
      description: "Returns a webhook handler including its code.",
      inputSchema: {
        id: z.uuid().describe("The handler id"),
      },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ id }) => {
      try {
        return jsonResult(getHandler(parseUUID(id)));
      } catch {
        return errorResult(`Handler not found: ${id}`);
      }
    },
  );

  server.registerTool(
    "create-handler",
    {
      title: "Create webhook handler",
      description:
        "Creates a new webhook handler. The handler code runs for matching requests; see the 'handlers' manual page for the code API. Code with a top-level import or export is an ES module: it exports async function handle(req, resp, ctx, locals) and can import other handlers from '@handlers/<module_name>'.",
      inputSchema: {
        name: z.string().min(1).describe("Display name for the handler"),
        code: z.string().min(1).describe("Typescript handler code"),
        module_name: moduleNameSchema
          .optional()
          .describe(
            "Name other handlers import this one by (@handlers/<module_name>). Defaults to one derived from name.",
          ),
        path: pathSchema.optional(),
        method: methodSchema.optional(),
        order: z
          .number()
          .int()
          .min(0)
          .optional()
          .describe(
            "Execution order (defaults to after all existing handlers)",
          ),
        jku: z.string().optional().describe("JWKS URL for JWT verification"),
        jwks: z
          .string()
          .optional()
          .describe("Inline JWKS for JWT verification"),
        mtls_ca: z.string().optional().describe(mtlsCaDescription),
      },
      annotations: {
        readOnlyHint: false,
        // Additive: creates a new handler without touching existing ones
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: false,
      },
    },
    ({ name, code, module_name, path, method, order, jku, jwks, mtls_ca }) => {
      const mtlsCaError = validateMtlsCa(mtls_ca);
      if (mtlsCaError) return errorResult(mtlsCaError);
      const input = normalizeHandlerInput(
        {
          id: randomUUID(),
          version_id: "1",
          name,
          code,
          module_name,
          path,
          method,
          order: order ?? getNextHandlerOrder(),
          jku,
          jwks,
          mtls_ca,
        },
        { creating: true },
      );
      if ("error" in input) return errorResult(input.error);
      return jsonResult(createHandler(input.value as Handler));
    },
  );

  server.registerTool(
    "update-handler",
    {
      title: "Update webhook handler",
      description:
        "Updates a webhook handler. Only the provided fields are changed. Set path and method to null together to make it module-only.",
      inputSchema: {
        id: z.uuid().describe("The handler id"),
        name: z.string().min(1).optional(),
        code: z.string().min(1).optional(),
        module_name: moduleNameSchema.optional(),
        path: pathSchema.nullable().optional(),
        method: methodSchema.nullable().optional(),
        order: z.number().int().min(0).optional(),
        jku: z.string().nullable().optional(),
        jwks: z.string().nullable().optional(),
        mtls_ca: z.string().nullable().optional().describe(mtlsCaDescription),
      },
      annotations: {
        readOnlyHint: false,
        // Overwrites existing fields (e.g. handler code) irreversibly
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    ({ id, ...updates }) => {
      const mtlsCaError = validateMtlsCa(updates.mtls_ca);
      if (mtlsCaError) return errorResult(mtlsCaError);
      let existing;
      try {
        existing = getHandler(parseUUID(id));
      } catch {
        return errorResult(`Handler not found: ${id}`);
      }
      const changes = Object.fromEntries(
        Object.entries(updates).filter(([, v]) => v !== undefined),
      );
      const input = normalizeHandlerInput(
        { ...existing, ...changes },
        { creating: false },
      );
      if ("error" in input) return errorResult(input.error);
      return jsonResult(updateHandler(input.value as Handler));
    },
  );

  server.registerTool(
    "delete-handler",
    {
      title: "Delete webhook handler",
      description: "Permanently deletes a webhook handler.",
      inputSchema: {
        id: z.uuid().describe("The handler id"),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    ({ id }) => {
      try {
        getHandler(parseUUID(id));
      } catch {
        return errorResult(`Handler not found: ${id}`);
      }
      deleteHandler(parseUUID(id));
      return textResult(`Handler deleted: ${id}`);
    },
  );
}
