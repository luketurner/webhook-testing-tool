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
import { bulkReorderSchema } from "./schema";
import { validateMtlsCa } from "./mtls-ca";

export const handlerController = {
  "/api/handlers": {
    GET: (req) => {
      return apiResponse.success(getAllHandlers());
    },
    POST: async (req) => {
      const handlerData = await req.json();
      const mtlsCaError = validateMtlsCa(handlerData?.mtls_ca);
      if (mtlsCaError) return apiResponse.error(mtlsCaError, 400);

      // Auto-assign order if not provided
      if (handlerData.order === undefined || handlerData.order === null) {
        handlerData.order = getNextHandlerOrder();
      }

      createHandler(handlerData);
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
      updateHandler(handlerData);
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
