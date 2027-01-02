// Globals available to TCP handler code, declared for the TCP handler editor.
export const TCP_HANDLER_TYPE_DECLARATIONS = `
    // Console object available in TCP handler code
    declare var console: {
      log: (...args: any[]) => void;
      debug: (...args: any[]) => void;
      info: (...args: any[]) => void;
      warn: (...args: any[]) => void;
      error: (...args: any[]) => void;
    };

    // TCP handler execution context variables
    declare var data: string; // Incoming TCP data as a string
    declare function send(data: string): void; // Send data back to the TCP client

    // Shared state object (shared across all TCP handler executions)
    declare var shared: Record<string, any>;

    declare interface FileInfo {
      /** Normalized absolute path, e.g. "/public_html/index.html" */
      path: string;
      /** The last path segment */
      name: string;
      kind: "file" | "folder";
      /** Null for folders */
      content_type: string | null;
      /** Bytes of content (0 for folders) */
      size: number;
      /** Milliseconds since the epoch */
      created_at: number;
      updated_at: number;
    }

    declare interface FileWriteOptions {
      /** Defaults to the file's current content type, or one guessed from its name */
      contentType?: string;
    }

    declare interface Files {
      /** A file's content, base64-encoded, or null if there's no file at the path */
      read(path: string): string | null;
      /** A file's content as UTF-8 text, or null if there's no file at the path */
      readText(path: string): string | null;
      /** Creates or replaces a file (content base64-encoded), creating missing folders */
      write(path: string, base64: string, options?: FileWriteOptions): FileInfo;
      /** Creates or replaces a file with UTF-8 text, creating missing folders */
      writeText(path: string, text: string, options?: FileWriteOptions): FileInfo;
      /** Metadata for a file or folder, or null if nothing is at the path */
      stat(path: string): FileInfo | null;
      /** The entries in a folder (default "/"); a missing folder is empty */
      list(folder?: string, options?: { recursive?: boolean }): FileInfo[];
      exists(path: string): boolean;
      /** Creates a folder and any missing parents */
      createFolder(path: string): FileInfo;
      /** Deletes a file, or a folder and everything in it. False if nothing was there */
      delete(path: string): boolean;
      /** Moves or renames a file or folder. Never overwrites */
      move(from: string, to: string): FileInfo;
    }

    /** The shared file system, stored in the database (same as HTTP handlers). */
    declare var files: Files;

    // Promise-related helpers
    declare var sleep: (ms: number) => Promise<void>;

    // Base64 encoding/decoding functions
    declare function btoa(data: string): string;
    declare function atob(data: string): string;
    `;
