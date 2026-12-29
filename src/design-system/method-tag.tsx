/** An HTTP method as plain monospace text. Methods carry no color. */
export function MethodTag({ method }: { method: string }) {
  return (
    <span className="wtt-mono" style={{ fontWeight: 600 }}>
      {method}
    </span>
  );
}
