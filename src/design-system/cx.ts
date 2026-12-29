import clsx, { type ClassValue } from "clsx";

/** Joins class names. Internal to the design system. */
export function cx(...values: ClassValue[]): string {
  return clsx(values);
}
