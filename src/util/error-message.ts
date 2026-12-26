/**
 * The message of a thrown value. Unlike an `instanceof Error` check, this also
 * works for errors created in another VM context, such as handler code.
 */
export function getErrorMessage(error: unknown): string {
  try {
    if (typeof error === "object" && error !== null && "message" in error) {
      return String(error.message);
    }
    return String(error);
  } catch {
    // e.g. Object.create(null), which has no toString()
    return "Unknown error";
  }
}
