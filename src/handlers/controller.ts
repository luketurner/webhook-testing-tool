import "@/server-only";

import { apiResponse } from "@/util/api-response";
import {
  createHandler,
  deleteHandler,
  getAllHandlers,
  getHandler,
  getNextHandlerOrder,
  reorderHandlers,
  updateHandler,
} from "./model";
import { bulkReorderSchema, type Handler } from "./schema";
import { validateMtlsCa } from "./mtls-ca";
import { normalizeHandlerInput } from "./handler-input";

export const handlerController = {
  "/api/handlers": {
    GET: (req) => {
      return apiResponse.success(getAllHandlers());
    },
    POST: async (req) => {
      const handlerData = await req.json();
      const mtlsCaError = validateMtlsCa(handlerData?.mtls_ca);
      if (mtlsCaError) return apiResponse.error(mtlsCaError, 400);

      const input = normalizeHandlerInput(handlerData, { creating: true });
      if ("error" in input) return apiResponse.error(input.error, 400);

      // Auto-assign order if not provided
      if (input.value.order === undefined || input.value.order === null) {
        input.value.order = getNextHandlerOrder();
      }

      createHandler(input.value as Handler);
      return apiResponse.ok();
    },
  },
  "/api/handlers/:id": {
    GET: (req) => {
      return apiResponse.success(getHandler(req.params.id));
    },
    PUT: async (req) => {
      const handlerData = await req.json();
      const mtlsCaError = validateMtlsCa(handlerData?.mtls_ca);
      if (mtlsCaError) return apiResponse.error(mtlsCaError, 400);
      // Method and path are checked as a pair, so a PUT with only one of them
      // takes the other from the stored handler.
      let route = {};
      if ("method" in handlerData !== "path" in handlerData) {
        const { method, path } = getHandler(req.params.id);
        route = { method, path };
      }
      const input = normalizeHandlerInput(
        { ...route, ...handlerData, id: req.params.id },
        { creating: false },
      );
      if ("error" in input) return apiResponse.error(input.error, 400);
      updateHandler(input.value as Handler);
      return apiResponse.ok();
    },
    DELETE: async (req) => {
      deleteHandler(req.params.id);
      return apiResponse.deleted();
    },
  },
  "/api/handlers/reorder": {
    POST: async (req) => {
      const validatedData = bulkReorderSchema.parse(await req.json());
      reorderHandlers(validatedData.updates);
      return apiResponse.ok();
    },
  },
};
