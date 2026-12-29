import type { ReactNode } from "react";
import { Link, type To } from "react-router";

interface TextLinkProps {
  to: To;
  children: ReactNode;
}

/** An inline link to a dashboard route. */
export function TextLink({ to, children }: TextLinkProps) {
  return (
    <Link to={to} className="text-accent underline-offset-2 hover:underline">
      {children}
    </Link>
  );
}
