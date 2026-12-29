import type { ReactNode } from "react";
import SyntaxHighlighter from "react-syntax-highlighter";
import { atomOneDark } from "react-syntax-highlighter/dist/esm/styles/hljs";
import { cx } from "./cx";

interface CodeBlockProps {
  value: string;
  /** highlight.js language name. Omit for plain text. */
  language?: string;
  /** Buttons shown above the code, right-aligned. */
  actions?: ReactNode;
  /** Wrap long lines instead of scrolling (base64, hex, curl). */
  wrap?: boolean;
  /** Bright text on black, for program output. */
  terminal?: boolean;
}

const BLOCK =
  "m-0 overflow-x-auto border border-rule bg-app p-3 font-mono text-[12px] leading-relaxed";

export function CodeBlock({
  value,
  language,
  actions,
  wrap,
  terminal,
}: CodeBlockProps) {
  return (
    <div className="min-w-0">
      {actions && (
        <div className="mb-1 flex items-center justify-end gap-1">
          {actions}
        </div>
      )}
      {language ? (
        <SyntaxHighlighter
          language={language}
          style={atomOneDark}
          className={BLOCK}
          customStyle={{ background: "var(--color-app)", padding: "12px" }}
          wrapLongLines={wrap}
        >
          {value}
        </SyntaxHighlighter>
      ) : (
        <pre
          className={cx(
            BLOCK,
            wrap && "break-all whitespace-pre-wrap",
            terminal ? "bg-black text-[#72CA9B]" : "text-fg",
          )}
        >
          <code>{value}</code>
        </pre>
      )}
    </div>
  );
}
