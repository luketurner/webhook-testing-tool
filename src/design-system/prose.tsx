import type { MouseEvent } from "react";

interface ProseProps {
  /** Trusted HTML rendered by the server (the manual). */
  html: string;
  onClick?: (event: MouseEvent<HTMLDivElement>) => void;
}

export function Prose({ html, onClick }: ProseProps) {
  return (
    <div
      className="prose prose-invert prose-sm max-w-none prose-headings:font-semibold prose-a:text-accent prose-code:before:content-none prose-code:after:content-none prose-pre:bg-app prose-pre:border prose-pre:border-rule"
      onClick={onClick}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
