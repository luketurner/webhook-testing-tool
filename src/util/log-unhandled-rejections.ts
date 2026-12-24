import "@/server-only";

declare global {
  var _wtt_logs_unhandled_rejections: boolean | undefined;
}

/**
 * Logs unhandled promise rejections instead of letting them stop the server.
 * Handler code can cause them, e.g. with a forward(url).then() that fails.
 *
 * Call this once startup has finished, so that a failed startup still exits.
 */
export function logUnhandledRejections(): void {
  // Hot reload runs the caller again in the same process.
  if (globalThis._wtt_logs_unhandled_rejections) return;
  globalThis._wtt_logs_unhandled_rejections = true;
  process.on("unhandledRejection", (reason) => {
    console.error("Unhandled promise rejection:", reason);
  });
}
