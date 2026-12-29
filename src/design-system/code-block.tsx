import type { ReactNode } from "react";
import SyntaxHighlighter from "react-syntax-highlighter";
import { github } from "react-syntax-highlighter/dist/esm/styles/hljs";

interface CodeBlockProps {
  value: string;
  /** Highlight with this language (json, xml, html, ...). Plain text if omitted. */
  language?: string;
  /** Buttons pinned to the top-right corner. */
  actions?: ReactNode;
  /** Wrap long lines instead of scrolling horizontally. */
  wrap?: boolean;
  /** Dark background, for console output. */
  terminal?: boolean;
  /** Cap the height and scroll. */
  maxHeight?: boolean;
}

/** Read-only code or payload text. */
export function CodeBlock({
  value,
  language,
  actions,
  wrap,
  terminal,
  maxHeight,
}: CodeBlockProps) {
  return (
    <div
      className="wtt-code"
      data-wrap={wrap || undefined}
      data-terminal={terminal || undefined}
      data-max-height={maxHeight || undefined}
    >
      {language ? (
        <SyntaxHighlighter
          language={language}
          style={github}
          customStyle={{ background: "transparent", padding: 12, margin: 0 }}
          PreTag="pre"
        >
          {value}
        </SyntaxHighlighter>
      ) : (
        <pre>
          <code>{value}</code>
        </pre>
      )}
      {actions && <div className="wtt-code-actions">{actions}</div>}
    </div>
  );
}
