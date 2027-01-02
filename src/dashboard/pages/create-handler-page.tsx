import { useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Page } from "@/design-system";
import { HandlerForm } from "@/handlers/handler-form";
import type { Handler } from "@/handlers/schema";
import { HTTP_METHODS } from "@/util/http";
import { randomUUID } from "@/util/uuid";
import { useResourceCreator } from "../hooks";

export const CreateHandlerPage = () => {
  const { mutate } = useResourceCreator("handlers");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const id = useMemo(() => randomUUID(), []);

  const methodParam = searchParams.get("method");
  const validMethod =
    methodParam && [...HTTP_METHODS, "*"].includes(methodParam)
      ? (methodParam as Handler["method"])
      : "*";

  const handleSave = useCallback(
    async (resource: Handler) => {
      await mutate(resource);
      navigate(`/handlers/${id}`);
    },
    [mutate],
  );

  return (
    <Page title="New handler" narrow>
      <HandlerForm
        initialValues={{
          id,
          version_id: "1",
          name: "",
          module_name: "",
          method: validMethod,
          path: searchParams.get("path") || "",
          code: "resp.status = 200;\nresp.body = { status: 'ok' };",
          jku: "",
          jwks: "",
          mtls_ca: "",
        }}
        onChange={handleSave}
      />
    </Page>
  );
};
