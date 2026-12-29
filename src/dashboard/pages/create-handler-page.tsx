import { useCallback, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { Page } from "@/design-system";
import {
  HandlerForm,
  type HandlerFormValues,
} from "@/components/handlers/handler-form";
import type { Handler } from "@/handlers/schema";
import { HTTP_METHODS } from "@/util/http";
import { randomUUID } from "@/util/uuid";
import { useResourceCreator } from "../hooks";

function methodParam(value: string | null): Handler["method"] {
  return [...HTTP_METHODS, "*" as const].find((m) => m === value) ?? "*";
}

export const CreateHandlerPage = () => {
  const { mutate } = useResourceCreator("handlers");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const id = useMemo(() => randomUUID(), []);

  const handleSave = useCallback(
    async (resource: HandlerFormValues) => {
      await mutate(resource);
      navigate(`/handlers/${id}`);
    },
    [mutate, navigate, id],
  );

  return (
    <Page title="New handler">
      <HandlerForm
        initialValues={{
          id,
          version_id: "1",
          name: "",
          method: methodParam(searchParams.get("method")),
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
