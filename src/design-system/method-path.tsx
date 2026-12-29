import { MethodTag } from "./method-tag";

/** "POST /orders/1042": a method and a path, both monospace. */
export function MethodPath({ method, path }: { method: string; path: string }) {
  return (
    <>
      <MethodTag method={method} /> <span className="wtt-mono">{path}</span>
    </>
  );
}
