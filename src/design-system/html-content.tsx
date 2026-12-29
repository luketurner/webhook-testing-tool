import { Typography } from "@mantine/core";
import type { MouseEventHandler } from "react";

/** Trusted, server-rendered HTML (the manual) with readable typography. */
export function HtmlContent({
  html,
  onClick,
}: {
  html: string;
  onClick?: MouseEventHandler<HTMLDivElement>;
}) {
  return (
    <Typography className="wtt-prose">
      <div onClick={onClick} dangerouslySetInnerHTML={{ __html: html }} />
    </Typography>
  );
}
