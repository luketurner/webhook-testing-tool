interface StatusCodeProps {
  code: number | null | undefined;
  text?: string | null;
}

/** HTTP status, colored only for 4xx (amber) and 5xx (red). */
export function StatusCode({ code, text }: StatusCodeProps) {
  if (!code) return null;
  const className =
    code >= 500
      ? "wtt-danger-text"
      : code >= 400
        ? "wtt-warning-text"
        : undefined;
  return (
    <span className={className}>
      <span className="wtt-mono" style={{ fontWeight: 600 }}>
        {code}
      </span>
      {text ? ` ${text}` : null}
    </span>
  );
}
