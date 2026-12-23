import "@/server-only";
import net from "net";
import tls from "tls";

/** A minimal SMTP client, so specs control exactly what goes over the socket. */
export class SmtpTestClient {
  private buffered = "";
  private closed = false;
  private wake: (() => void) | null = null;

  private constructor(private socket: net.Socket) {
    this.attach(socket);
  }

  /** Connects and reads the greeting. */
  static async connect(port: number): Promise<SmtpTestClient> {
    const client = new SmtpTestClient(net.connect(port, "localhost"));
    await client.reply();
    return client;
  }

  private attach(socket: net.Socket) {
    this.socket = socket;
    socket.on("data", (chunk) => {
      this.buffered += chunk.toString();
      this.wake?.();
    });
    socket.on("close", () => {
      this.closed = true;
      this.wake?.();
    });
    socket.on("error", () => {});
  }

  /** Reads one reply, which may span several lines (`250-...`). */
  async reply(): Promise<string> {
    while (true) {
      const match = /^(?:\d{3}-.*\r\n)*\d{3} .*\r\n/.exec(this.buffered);
      if (match) {
        this.buffered = this.buffered.slice(match[0].length);
        return match[0].trimEnd();
      }
      if (this.closed) throw new Error("Connection closed");
      await new Promise<void>((resolve) => (this.wake = resolve));
    }
  }

  write(data: string | Buffer) {
    this.socket.write(data);
  }

  send(command: string): Promise<string> {
    this.write(`${command}\r\n`);
    return this.reply();
  }

  /** Sends a message and returns the server's reply to it. */
  async deliver(
    message: string | Buffer,
    { from = "sender@example.com", to = ["user@mail.test"] } = {},
  ): Promise<string> {
    await this.send(`MAIL FROM:<${from}>`);
    for (const address of to) await this.send(`RCPT TO:<${address}>`);
    await this.send("DATA");
    this.write(message);
    return this.send("\r\n.");
  }

  /**
   * Upgrades to TLS, trusting only the self-signed certificate `ca`, and returns
   * the server certificate's fingerprint. `options` can restrict what is
   * negotiated.
   */
  async startTls(
    ca: string | Buffer,
    options: Pick<tls.ConnectionOptions, "maxVersion" | "ciphers"> = {},
  ): Promise<string> {
    await this.send("STARTTLS");
    const plain = this.socket;
    plain.removeAllListeners("data");
    const secure = tls.connect({
      ...options,
      socket: plain,
      ca,
      servername: "localhost",
    });
    await new Promise<void>((resolve, reject) => {
      secure.once("secureConnect", resolve);
      secure.once("error", reject);
    });
    this.attach(secure);
    return secure.getPeerCertificate().fingerprint256;
  }

  /** The TLS version this end negotiated, or null before STARTTLS. */
  get tlsProtocol(): string | null {
    return this.socket instanceof tls.TLSSocket
      ? this.socket.getProtocol()
      : null;
  }

  close() {
    this.socket.destroy();
  }
}
