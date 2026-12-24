import "@/server-only";
import { runInNewContext } from "vm";
import { Transpiler } from "bun";
import {
  acquireSharedState,
  unsavedKeysWarning,
  type SharedStateLease,
} from "@/shared-state/live";
import type { TcpHandlerExecution } from "@/tcp-handler-executions/schema";
import type { TcpHandler } from "@/tcp-handlers/schema";
import { getErrorMessage } from "@/util/error-message";

export type TcpHandlerResult = Pick<
  TcpHandlerExecution,
  "status" | "error_message" | "console_output"
>;

/**
 * Runs a TCP handler for one chunk of data and waits for it to finish. Never
 * rejects: an error in the handler is part of the result.
 *
 * `send` returns false if the connection is closed.
 */
export async function runTcpHandler(
  handler: TcpHandler,
  data: string,
  send: (bytes: Uint8Array) => boolean,
): Promise<TcpHandlerResult> {
  const consoleOutput: string[] = [];
  const capture =
    (level: string) =>
    (...args: unknown[]) => {
      consoleOutput.push(
        `[${level}] ${args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg))).join(" ")}`,
      );
    };

  let status: TcpHandlerResult["status"] = "success";
  let errorMessage: string | null = null;
  let shared: SharedStateLease | undefined;

  try {
    shared = acquireSharedState();
    const code = new Transpiler({ loader: "ts" }).transformSync(handler.code);

    // Wrap the code in an async function to support await
    await runInNewContext(`(async () => { ${code} })()`, {
      data,
      send: (response: string) => {
        if (!send(new Uint8Array(Buffer.from(response)))) {
          consoleOutput.push(
            "[WARN] send() did nothing because the connection is closed",
          );
        }
      },
      console: {
        log: capture("LOG"),
        debug: capture("DEBUG"),
        info: capture("INFO"),
        warn: capture("WARN"),
        error: capture("ERROR"),
      },
      shared: shared.data,
      sleep: (ms: number): Promise<void> =>
        new Promise((resolve) => setTimeout(resolve, ms)),
      btoa,
      atob,
    });
  } catch (e) {
    console.error("Error running TCP handler script", e);
    status = "error";
    errorMessage = getErrorMessage(e);
  } finally {
    if (shared) {
      const unsavedKeys = shared.save();
      if (unsavedKeys.length > 0) {
        consoleOutput.push(unsavedKeysWarning(unsavedKeys));
      }
      shared.release();
    }
  }

  if (consoleOutput.length > 0) {
    console.log(`TCP Handler console output:\n${consoleOutput.join("\n")}`);
  }

  return {
    status,
    error_message: errorMessage,
    console_output: consoleOutput.join("\n") || null,
  };
}
