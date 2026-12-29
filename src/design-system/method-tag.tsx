/** An HTTP method as plain monospace text; "*" means any method. */
export function MethodTag({ method }: { method: string }) {
  return (
    <span className="font-mono text-[13px] font-semibold tracking-tight">
      {method === "*" ? "ANY" : method.toUpperCase()}
    </span>
  );
}
