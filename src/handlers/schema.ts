import { HTTP_METHODS } from "@/util/http";
import { uuidSchema } from "@/util/uuid";
import { z } from "zod/v4";
import type { EntityId } from "@/types/common";
import { isBlank, splitPemCertificates } from "@/util/pem";
import { MODULE_NAME_PATTERN } from "./module-name";

// Empty form fields and missing columns both mean "no route".
const emptyToNull = (value: unknown) =>
  value === "" || value === undefined ? null : value;

export const MODULE_NAME_MESSAGE =
  "Use only lowercase letters, numbers, - and _";
export const ROUTE_MESSAGE = "Set both method and path, or neither";

export const handlerSchema = z.object({
  id: uuidSchema,
  version_id: z.string().min(1),
  name: z.string().min(1),
  code: z.string().min(1),
  // Imported by other handlers as `@handlers/<module_name>`.
  module_name: z.string().regex(MODULE_NAME_PATTERN, MODULE_NAME_MESSAGE),
  // Both null for a module-only handler, which never handles requests itself.
  path: z.preprocess(emptyToNull, z.string().min(1).nullable()),
  method: z.preprocess(emptyToNull, z.enum(["*", ...HTTP_METHODS]).nullable()),
  order: z.number().int().min(0),
  jku: z.string().nullish(),
  jwks: z.string().nullish(),
  // PEM bundle (one or more CA certificates) that this handler checks the
  // request's client certificate against. Blank means no check.
  mtls_ca: z
    .string()
    .nullish()
    .refine((v) => isBlank(v) || splitPemCertificates(v!).length > 0, {
      message:
        "Must contain at least one PEM certificate (-----BEGIN CERTIFICATE-----)",
    }),
});

/** True if the handler has no method and path, so it's only imported. */
export function isModuleOnly(handler: {
  method?: string | null;
  path?: string | null;
}): boolean {
  return !handler.method && !handler.path;
}

/** Adds the "both or neither" check for method and path to a handler schema. */
export function withRouteCheck<
  T extends z.ZodType<{ method?: string | null; path?: string | null }>,
>(schema: T) {
  return schema.superRefine((handler, ctx) => {
    if (!handler.method === !handler.path) return;
    ctx.addIssue({
      code: "custom",
      message: ROUTE_MESSAGE,
      path: [handler.method ? "path" : "method"],
    });
  });
}

export const handlerMetaSchema = handlerSchema.omit({
  code: true,
});

export const bulkReorderSchema = z.object({
  updates: z
    .array(
      z.object({
        id: uuidSchema,
        order: z.number().int().min(0),
      }),
    )
    .min(1),
});

export type Handler = z.infer<typeof handlerSchema>;
/** A handler to create: the module name defaults to one derived from the name. */
export type NewHandler = Omit<Handler, "module_name"> & {
  module_name?: string;
};
export type HandlerMeta = z.infer<typeof handlerMetaSchema>;
export type HandlerId = EntityId<Handler>;
export type BulkReorderRequest = z.infer<typeof bulkReorderSchema>;
