import "@/server-only";
import { HTTP_METHODS } from "@/util/http";
import { getHandlerByModuleName, nextModuleName } from "./model";
import { MODULE_NAME_MESSAGE, ROUTE_MESSAGE, handlerSchema } from "./schema";

const routeSchema = handlerSchema.pick({ method: true, path: true });

type HandlerInput = Record<string, unknown>;

export type HandlerInputResult =
  { ok: true; value: HandlerInput } | { ok: false; error: string };

/**
 * Checks and normalizes the module name and route of a handler sent to the API
 * or MCP tools, before it's saved:
 *
 * - A missing module name is derived from the handler's name (only when
 *   creating), so callers from before module names existed keep working.
 * - An empty method or path is stored as null (a module-only handler). Method
 *   and path must be both set or both empty.
 * - The module name must be valid and not used by another handler.
 *
 * Fields that aren't in `input` are left alone, so partial updates work.
 */
export function normalizeHandlerInput(
  input: HandlerInput,
  { creating }: { creating: boolean },
): HandlerInputResult {
  const value: HandlerInput = { ...input };

  if (
    creating &&
    (value.module_name === undefined || value.module_name === "")
  ) {
    value.module_name = nextModuleName(
      typeof value.name === "string" ? value.name : "",
    );
  }

  if ("method" in value || "path" in value || creating) {
    const route = routeSchema.safeParse({
      method: value.method,
      path: value.path,
    });
    if (!route.success) {
      return {
        ok: false,
        error: `Invalid method or path. Method must be one of *, ${HTTP_METHODS.join(", ")}.`,
      };
    }
    if (!route.data.method !== !route.data.path) {
      return { ok: false, error: ROUTE_MESSAGE };
    }
    value.method = route.data.method;
    value.path = route.data.path;
  }

  if (value.module_name !== undefined) {
    const moduleName = handlerSchema.shape.module_name.safeParse(
      value.module_name,
    );
    if (!moduleName.success) {
      return {
        ok: false,
        error: `Invalid module name: ${MODULE_NAME_MESSAGE}`,
      };
    }
    const existing = getHandlerByModuleName(moduleName.data);
    if (existing && existing.id !== value.id) {
      return {
        ok: false,
        error: `Module name '${moduleName.data}' is already used by handler '${existing.name}'`,
      };
    }
  }

  return { ok: true, value };
}
