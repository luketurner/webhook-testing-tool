import { Stack } from "@mantine/core";
import type { ReactNode } from "react";

interface PublicPageProps {
  /** Panel heading. Omit for full-width content such as a shared request. */
  title?: ReactNode;
  description?: ReactNode;
  /** Full-width content instead of a centered panel. */
  wide?: boolean;
  children?: ReactNode;
}

/** Frame for pages shown without the dashboard chrome. */
export function PublicPage({
  title,
  description,
  wide,
  children,
}: PublicPageProps) {
  return (
    <div className="wtt-public">
      <header className="wtt-public-header">Webhook Testing Tool</header>
      <div className="wtt-public-body" data-wide={wide || undefined}>
        {wide ? (
          children
        ) : (
          <div className="wtt-public-panel">
            <Stack gap="md">
              {(title || description) && (
                <Stack gap={4}>
                  {title && <h1 className="wtt-page-title">{title}</h1>}
                  {description && (
                    <div className="wtt-muted">{description}</div>
                  )}
                </Stack>
              )}
              {children}
            </Stack>
          </div>
        )}
      </div>
    </div>
  );
}
