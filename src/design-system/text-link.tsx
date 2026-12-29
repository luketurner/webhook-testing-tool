import { Anchor } from "@mantine/core";
import type { ReactNode } from "react";
import { Link, type To } from "react-router";

/** An inline text link to a dashboard route (react-router). */
export function TextLink({ to, children }: { to: To; children: ReactNode }) {
  return (
    <Anchor component={Link} to={to} c="var(--wtt-link)" underline="always">
      {children}
    </Anchor>
  );
}
