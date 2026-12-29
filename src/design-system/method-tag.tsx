/** An HTTP method as plain monospace text. Methods carry no color. */
export function MethodTag({ method }: { method: string }) {
  return (
    <span className="font-mono text-[12px] font-semibold text-fg">
      {method === "*" ? "ANY" : method}
    </span>
  );
}
