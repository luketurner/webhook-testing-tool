import type { ReactNode } from "react";
import { tokens } from "./tokens";

/**
 * Label, description and error around a control that isn't a text field,
 * such as a code editor or a key/value editor.
 */
export function Field({
  label,
  description,
  error,
  children,
  id,
}: {
  label: ReactNode;
  description?: ReactNode;
  error?: string;
  children: ReactNode;
  /** id of a labelable control inside, if any. */
  id?: string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {id ? (
        <label htmlFor={id} className={tokens.label}>
          {label}
        </label>
      ) : (
        <span className={tokens.label}>{label}</span>
      )}
      {children}
      {description && <p className={tokens.description}>{description}</p>}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
