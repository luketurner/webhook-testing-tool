import "@/server-only";

function logRejection(reason: unknown) {
  console.error("Unhandled promise rejection:", reason);
}

/**
 * Logs unhandled promise rejections instead of letting them stop the process.
 * Errors thrown while the entrypoint is still loading stop it as usual.
 */
export function logUnhandledRejections() {
  // Hot reloads call this again, so replace the previous listener
  if (globalThis._wtt_rejection_listener) {
    process.off("unhandledRejection", globalThis._wtt_rejection_listener);
  }
  globalThis._wtt_rejection_listener = logRejection;
  process.on("unhandledRejection", logRejection);
}
