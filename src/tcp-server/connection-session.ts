import "@/server-only";
import type { Socket } from "bun";
import { broadcastEvent } from "@/db/events";
import {
  createTcpConnection,
  getTcpConnectionMeta,
  updateTcpConnection,
} from "@/tcp-connections/model";
import type { TcpConnection } from "@/tcp-connections/schema";
import {
  createTcpHandlerExecution,
  updateTcpHandlerExecution,
} from "@/tcp-handler-executions/model";
import { getActiveTcpHandler } from "@/tcp-handlers/model";
import type { TcpHandler } from "@/tcp-handlers/schema";
import { fromBufferLike } from "@/util/base64";
import { now } from "@/util/datetime";
import { randomUUID } from "@/util/uuid";
import { runTcpHandler } from "./run-tcp-handler";
import { SocketWriter } from "./socket-writer";

const ACK = new Uint8Array(Buffer.from("ack\n"));
const ERROR = new Uint8Array(Buffer.from("error\n"));

/**
 * One TCP connection: records its data and replies to each received chunk, one
 * at a time and in the order they arrived.
 */
export class TcpConnectionSession {
  readonly id = randomUUID();
  #socket: Socket;
  #writer: SocketWriter;
  #receivedData: Uint8Array[] = [];
  #executionOrder = 0;
  /** Resolves when every chunk received so far has been replied to. */
  #queue: Promise<void> = Promise.resolve();
  #queued = 0;
  #clientEnded = false;
  #closed = false;

  constructor(socket: Socket, serverPort: number) {
    this.#socket = socket;
    this.#writer = new SocketWriter(socket);

    createTcpConnection({
      id: this.id,
      client_ip: socket.remoteAddress,
      client_port: socket.remotePort || 0,
      server_ip: "0.0.0.0",
      server_port: serverPort,
      received_data: null,
      sent_data: null,
      status: "active",
      open_timestamp: now(),
      closed_timestamp: null,
    });
    broadcastEvent("tcp_connection", { action: "created", id: this.id });
  }

  /** The client sent data. */
  receive(data: Uint8Array) {
    // Copied because Bun may reuse the buffer after the callback returns
    const chunk = new Uint8Array(data);
    this.#receivedData.push(chunk);
    this.#update("updated", {
      received_data: fromBufferLike(Buffer.concat(this.#receivedData)),
    });

    // The chunk belongs to the handler that is active now, even if the handler
    // is edited or disabled while the chunk waits for its turn.
    const handler = getActiveTcpHandler();
    const order = handler ? this.#executionOrder++ : 0;
    this.#enqueue(async () => {
      if (handler) {
        await this.#runHandler(handler, chunk, order);
      } else {
        this.#writer.write(ACK);
      }
      this.#recordSentData();
    });
  }

  /** The client finished sending, but may still be waiting for replies. */
  clientEnd() {
    this.#clientEnded = true;
    this.#closeIfDone();
  }

  /** The socket can accept more data. */
  drain() {
    if (this.#writer.isEmpty) return;
    this.#writer.flush();
    if (this.#writer.isEmpty) this.#recordSentData();
    this.#closeIfDone();
  }

  /** The connection is gone. Chunks still in the queue are processed anyway. */
  close(status: "closed" | "failed") {
    if (this.#closed) return;
    this.#closed = true;
    this.#writer.close();
    this.#update(status, {
      status,
      closed_timestamp: now(),
      sent_data: this.#sentData(),
    });
  }

  #enqueue(task: () => Promise<void>) {
    this.#queued++;
    this.#queue = this.#queue
      .then(task)
      .catch((e) => {
        console.error(`Error replying on TCP connection ${this.id}:`, e);
      })
      .then(() => {
        this.#queued--;
        this.#closeIfDone();
      });
  }

  async #runHandler(handler: TcpHandler, chunk: Uint8Array, order: number) {
    const executionId = randomUUID();
    this.#record(() => {
      createTcpHandlerExecution({
        id: executionId,
        handler_id: handler.id,
        tcp_connection_id: this.id,
        order,
        timestamp: now(),
        status: "running",
        error_message: null,
        console_output: null,
      });
      broadcastEvent("tcp_connection", { action: "updated", id: this.id });
    });

    const result = await runTcpHandler(
      handler,
      new TextDecoder().decode(chunk),
      (bytes) => this.#writer.write(bytes),
    );
    if (result.status === "error") this.#writer.write(ERROR);

    this.#record(() =>
      updateTcpHandlerExecution({ id: executionId, ...result }),
    );
  }

  /** With half-open sockets, closing our side is up to us. */
  #closeIfDone() {
    if (
      this.#clientEnded &&
      !this.#closed &&
      this.#queued === 0 &&
      this.#writer.isEmpty
    ) {
      this.#socket.end();
    }
  }

  #sentData() {
    const { sent } = this.#writer;
    return sent.length > 0 ? fromBufferLike(Buffer.concat(sent)) : null;
  }

  #recordSentData() {
    this.#update("updated", { sent_data: this.#sentData() });
  }

  #update(action: string, fields: Partial<TcpConnection>) {
    this.#record(() => {
      updateTcpConnection({ id: this.id, ...fields });
      broadcastEvent("tcp_connection", { action, id: this.id });
    });
  }

  /** Runs a database write, which is dropped if the connection was deleted. */
  #record(write: () => void) {
    try {
      write();
    } catch (e) {
      if (this.#isDeleted()) return;
      console.error(`Error recording TCP connection ${this.id}:`, e);
    }
  }

  #isDeleted(): boolean {
    try {
      getTcpConnectionMeta(this.id);
      return false;
    } catch {
      return true;
    }
  }
}
