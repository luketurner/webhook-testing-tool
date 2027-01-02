// Globals available to handler code, declared for the handler editor (Monaco).
// AIDEV-NOTE: These declarations match what's available in the handler execution context.
export const HANDLER_TYPE_DECLARATIONS = `
    declare interface HandlerRequest {
      url: string;
      method: string;
      body?: any;
      params?: Record<string, string>;
      query: KVList<string>;
      headers: KVList<string>;
    }

    declare interface HandlerResponse {
      body?: any;
      body_raw?: string;
      headers: KVList<string>;
      status: number;
      statusMessage?: string | null;
      socket?: string; // Raw data to write directly to socket, bypassing HTTP
    }

    declare type KVList<T> = [string, T][];

    declare interface ForwardOptions {
      /** Send the client's Host header instead of the target's. */
      preserveHost?: boolean;
      /** Forward the path without the handler's mount prefix. */
      stripPrefix?: boolean;
      /** Milliseconds to wait for the complete response (default 30000). */
      timeout?: number;
      /** Skip TLS certificate verification. */
      insecure?: boolean;
    }

    declare interface ForwardResponse {
      status: number;
      statusMessage: string | null;
      headers: KVList<string>;
      /** Base64-encoded */
      body_raw: string;
    }

    declare interface TLSCertificate {
      subject?: Record<string, string | string[]> | null;
      issuer?: Record<string, string | string[]> | null;
      valid_from?: string | null;
      valid_to?: string | null;
      fingerprint?: string | null;
      fingerprint256?: string | null;
      serialNumber?: string | null;
      bits?: number | null;
      subjectaltname?: string | null;
    }

    declare interface TLSInfo {
      protocol?: string | null;
      cipher?: {
        name?: string | null;
        standardName?: string | null;
        version?: string | null;
      } | null;
      isSessionReused?: boolean | null;
      serverName?: string | null;
      alpnProtocol?: string | null;
      localCertificate?: TLSCertificate | null;
      clientCertRequested?: boolean | null;
      authorized?: boolean | null;
      authorizationError?: string | null;
      peerCertificate?: TLSCertificate | null;
    }

    declare interface RequestEvent {
      id: string;
      type: "inbound" | "outbound";
      status: "running" | "complete" | "error";
      shared_id?: string | null;
      // Any method the client sent, e.g. "PROPFIND". Only "*" handlers run
      // for methods outside GET, POST, PUT, DELETE, OPTIONS, HEAD and PATCH.
      request_method: string;
      request_url: string;
      request_headers: KVList<string>;
      request_query_params: KVList<string>;
      request_body?: string | null;
      request_timestamp: string;
      response_status?: number | null;
      response_status_message?: string | null;
      response_headers?: KVList<string> | null;
      response_body?: string | null;
      response_timestamp?: string | null;
      tls_info?: TLSInfo | null;
    }

    declare interface JWTVerificationResult {
      isValid: boolean;
      error?: string;
      algorithm?: string;
      keyId?: string;
    }

    declare interface ClientCertVerificationResult {
      isValid: boolean;
      error?: string;
      subject?: string;
      issuer?: string;
      fingerprint256?: string;
      serialNumber?: string;
      valid_from?: string;
      valid_to?: string;
    }

    declare interface Context {
      requestEvent: RequestEvent;
      jwtVerification?: JWTVerificationResult | null;
      clientCertVerification?: ClientCertVerificationResult | null;
    }

    // Console object available in handler code
    declare var console: {
      log: (...args: any[]) => void;
      debug: (...args: any[]) => void;
      info: (...args: any[]) => void;
      warn: (...args: any[]) => void;
      error: (...args: any[]) => void;
    };

    // JWT utility functions
    declare var jwt: {
      isJWTVerified: () => boolean;
      getJWTError: () => string | null;
      getJWTAlgorithm: () => string | null;
      getJWTKeyId: () => string | null;
      requireJWTVerification: () => void;
    };

    // Client certificate (mTLS) utility functions
    declare var clientCert: {
      isClientCertVerified: () => boolean;
      getClientCertError: () => string | null;
      requireClientCertVerification: () => void;
    };

    // Handler execution context variables
    declare var req: HandlerRequest;
    declare var resp: HandlerResponse;
    declare var locals: Record<string, any>;
    declare var ctx: Context;

    // Shared state object (persisted across requests and handlers)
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
      /**
       * Sends a stored file as the response: sets resp.body_raw and the
       * Content-Type header, and removes headers that described or cached the
       * previous body. Returns false, leaving resp alone, if there's no file
       * at the path.
       */
      serve(path: string): boolean;
    }

    /** The shared file system, stored in the database. */
    declare var files: Files;

    declare interface MultipartFile {
      /** The form field name */
      field: string;
      filename: string;
      contentType: string;
      size: number;
      /** Base64-encoded, ready for files.write */
      content: string;
    }

    declare interface MultipartForm {
      /** Text fields. A repeated field keeps its last value */
      fields: Record<string, string>;
      files: MultipartFile[];
    }

    /**
     * Parses a multipart/form-data body (default: req). Resolves to null if
     * the request isn't multipart/form-data.
     */
    declare function parseMultipart(request?: HandlerRequest): Promise<MultipartForm | null>;

    // Promise-related helpers
    declare var sleep: (ms: number) => Promise<void>;

    /**
     * Sends a request (by default, req) to another server and returns its response.
     * Throws BadGatewayError if the response body is over 10 MB or cut off.
     */
    declare function forward(
      baseUrl: string,
      request?: HandlerRequest,
      options?: ForwardOptions,
    ): Promise<ForwardResponse>;

    // Base64 encoding/decoding functions
    declare function btoa(data: string): string;
    declare function atob(data: string): string;

    // Error classes available for throwing in handler code
    declare abstract class HandlerError extends Error {
      abstract readonly statusCode: number;
      constructor(message: string);
    }

    declare class BadRequestError extends HandlerError {
      readonly statusCode: 400;
    }

    declare class UnauthorizedError extends HandlerError {
      readonly statusCode: 401;
    }

    declare class ForbiddenError extends HandlerError {
      readonly statusCode: 403;
    }

    declare class NotFoundError extends HandlerError {
      readonly statusCode: 404;
    }

    declare class MethodNotAllowedError extends HandlerError {
      readonly statusCode: 405;
    }

    declare class PayloadTooLargeError extends HandlerError {
      readonly statusCode: 413;
    }

    declare class UnsupportedMediaTypeError extends HandlerError {
      readonly statusCode: 415;
    }

    declare class UnprocessableEntityError extends HandlerError {
      readonly statusCode: 422;
    }

    declare class TooManyRequestsError extends HandlerError {
      readonly statusCode: 429;
    }

    declare class InternalServerError extends HandlerError {
      readonly statusCode: 500;
    }

    declare class NotImplementedError extends HandlerError {
      readonly statusCode: 501;
    }

    declare class BadGatewayError extends HandlerError {
      readonly statusCode: 502;
    }

    declare class ServiceUnavailableError extends HandlerError {
      readonly statusCode: 503;
    }

    declare class GatewayTimeoutError extends HandlerError {
      readonly statusCode: 504;
    }

    // Special error that causes socket to be aborted without sending a response
    declare class AbortSocketError extends Error {
      constructor(message?: string);
    }
    `;
