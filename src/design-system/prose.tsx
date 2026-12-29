import type { MouseEvent } from "react";

/** Rendered markdown (the manual), typeset like a printed page. */
export function Prose({
  html,
  onClick,
}: {
  html: string;
  onClick?: (event: MouseEvent<HTMLDivElement>) => void;
}) {
  return (
    <div
      className="prose prose-neutral mx-auto max-w-[68ch] px-8 pt-10 pb-20 prose-headings:font-medium prose-headings:tracking-tight prose-h1:text-3xl prose-h2:mt-10 prose-h2:border-t prose-h2:border-ink prose-h2:pt-3 prose-h2:text-lg prose-h2:font-semibold prose-a:underline-offset-2 prose-code:bg-wash prose-code:px-1 prose-code:font-normal prose-code:before:content-none prose-code:after:content-none prose-pre:rounded-none prose-pre:border-l-2 prose-pre:border-ink prose-pre:bg-wash prose-pre:text-ink prose-table:text-sm prose-th:border-b prose-th:border-ink"
      onClick={onClick}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
