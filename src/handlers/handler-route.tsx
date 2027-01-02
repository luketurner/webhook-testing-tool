import { MethodPath, StateTag } from "@/design-system";
import { isModuleOnly, type Handler } from "./schema";

/** A handler's method and path, or "Module only" if it has neither. */
export function HandlerRoute({
  handler,
}: {
  handler: Pick<Handler, "method" | "path">;
}) {
  if (isModuleOnly(handler)) return <StateTag state="module" />;
  return <MethodPath method={handler.method ?? ""} path={handler.path ?? ""} />;
}
