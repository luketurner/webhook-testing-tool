import "@/server-only";
import type { Socket } from "bun";
import { TcpConnectionSession } from "./connection-session";

// AIDEV-NOTE: TCP server implementation using Bun's TCP API to handle raw socket connections
// Tracks connection metadata and data in the database, automatically sends "ack" responses

const sessions = new WeakMap<Socket, TcpConnectionSession>();

export function startTcpServer(port: number) {
  const server = Bun.listen({
    hostname: "0.0.0.0",
    port,
    // Clients may finish sending and then wait for the reply (`nc -N`). By
    // default, Bun would close the connection before a slow handler replies.
    allowHalfOpen: true,
    socket: {
      open(socket) {
        sessions.set(socket, new TcpConnectionSession(socket, port));
      },

      data(socket, data) {
        sessions.get(socket)?.receive(data);
      },

      end(socket) {
        sessions.get(socket)?.clientEnd();
      },

      drain(socket) {
        sessions.get(socket)?.drain();
      },

      close(socket) {
        sessions.get(socket)?.close("closed");
        sessions.delete(socket);
      },

      error(socket, error) {
        const session = sessions.get(socket);
        console.error(`TCP connection error for ${session?.id}:`, error);
        session?.close("failed");
        sessions.delete(socket);
        // Nothing else would close a half-open socket without a session
        socket.terminate();
      },
    },
  });

  console.log(`TCP server listening on port ${port}`);
  return server;
}
