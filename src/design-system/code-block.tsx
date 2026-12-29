import type { CSSProperties, ReactNode } from "react";
import SyntaxHighlighter from "react-syntax-highlighter";
import { cn } from "./cn";

/**
 * A near-monochrome highlight theme: structure comes from weight and gray,
 * in keeping with the printed look.
 */
const ledgerTheme: Record<string, CSSProperties> = {
  hljs: { display: "block", color: "#000", background: "transparent" },
  "hljs-attr": { fontWeight: 600 },
  "hljs-attribute": { fontWeight: 600 },
  "hljs-name": { fontWeight: 600 },
  "hljs-tag": { color: "#595959" },
  "hljs-keyword": { fontWeight: 600 },
  "hljs-literal": { fontWeight: 600 },
  "hljs-string": { color: "#3d3d3d" },
  "hljs-number": { color: "#000" },
  "hljs-comment": { color: "#737373", fontStyle: "italic" },
  "hljs-punctuation": { color: "#737373" },
  "hljs-meta": { color: "#737373" },
};

export interface CodeBlockProps {
  value: string;
  /** Highlight as this language; omit for plain text. */
  language?: "json" | "xml" | "html" | "javascript" | "http" | "bash";
  /** Buttons placed above the block, at the right. */
  actions?: ReactNode;
  /** Soft-wrap long lines and break long tokens (base64, hex). */
  wrap?: boolean;
  /** Visually smaller, for console output and nested data. */
  size?: "sm" | "xs";
}

/** Read-only code or payload text on a light wash. */
export function CodeBlock({
  value,
  language,
  actions,
  wrap,
  size = "sm",
}: CodeBlockProps) {
  const textClass = size === "xs" ? "text-xs" : "text-[13px] leading-5";
  const preClass = cn(
    "m-0 overflow-x-auto border-l-2 border-ink bg-wash px-4 py-3 font-mono",
    textClass,
    wrap && "break-all whitespace-pre-wrap",
  );
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {actions && <div className="flex justify-end gap-1">{actions}</div>}
      {language ? (
        <SyntaxHighlighter
          language={language}
          style={ledgerTheme}
          className={preClass}
          customStyle={{ padding: undefined, background: undefined }}
          wrapLongLines={wrap}
        >
          {value}
        </SyntaxHighlighter>
      ) : (
        <pre className={preClass}>
          <code>{value}</code>
        </pre>
      )}
    </div>
  );
}
