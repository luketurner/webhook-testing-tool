import "@/server-only";
import type { Socket } from "bun";

/**
 * Writes to a socket without losing what it can't accept yet. Call `flush()`
 * from the socket's `drain` callback to send the rest.
 */
export class SocketWriter {
  /** Everything the socket has accepted so far. */
  readonly sent: Uint8Array[] = [];
  #socket: Socket;
  #pending: Uint8Array[] = [];
  #closed = false;

  constructor(socket: Socket) {
    this.#socket = socket;
  }

  get isEmpty(): boolean {
    return this.#pending.length === 0;
  }

  /** Returns false, and does nothing, if the connection is closed. */
  write(bytes: Uint8Array): boolean {
    if (this.#closed) return false;
    if (bytes.length > 0) {
      this.#pending.push(bytes);
      this.flush();
    }
    return true;
  }

  flush() {
    while (!this.#closed && this.#pending.length > 0) {
      const bytes = this.#pending[0];
      // Negative if the socket is closing; the close callback follows
      const written = Math.max(this.#socket.write(bytes), 0);
      if (written > 0) this.sent.push(bytes.subarray(0, written));
      if (written < bytes.length) {
        this.#pending[0] = bytes.subarray(written);
        return;
      }
      this.#pending.shift();
    }
  }

  /** The connection is gone, so anything still waiting can't be sent. */
  close() {
    this.#closed = true;
    this.#pending = [];
  }
}
