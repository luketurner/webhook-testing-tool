import Editor, { loader } from "@monaco-editor/react";
import { loadEsToolkitTypes } from "@/handler-runtime/load-es-toolkit-types";
import { useEditorTypes } from "./use-editor-types";

// Note -- I'm getting errors when using the useMonaco hook, so using loader init instead.
// AIDEV-NOTE: These type declarations match what's available in the handler execution context
const HTTP_HANDLER_TYPES = `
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
      status: "active" | "inactive" | "deleted";
      shared_id?: string | null;
      request_method: "GET" | "POST" | "PUT" | "DELETE" | "PATCH" | "HEAD" | "OPTIONS" | "CONNECT" | "TRACE";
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

    // Promise-related helpers
    declare var sleep: (ms: number) => Promise<void>;

    /** Sends a request (by default, req) to another server and returns its response. */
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

loader.init().then((monaco) => {
  monaco.languages.typescript.typescriptDefaults.setCompilerOptions({
    ...monaco.languages.typescript.typescriptDefaults.getCompilerOptions(),
    target: monaco.languages.typescript.ScriptTarget.ES2020,
    module: monaco.languages.typescript.ModuleKind.ESNext,
  });
});

export interface CodeEditorProps {
  onChange: (value: string) => void;
  defaultValue?: string;
  value?: string;
  defaultLanguage?: string;
}

export function CodeEditor({
  onChange,
  defaultValue,
  value,
  defaultLanguage = "typescript",
}: CodeEditorProps) {
  const addTypes = useEditorTypes(
    HTTP_HANDLER_TYPES,
    "file:///http-handler.d.ts",
  );

  return (
    <Editor
      defaultLanguage={defaultLanguage}
      onMount={(_editor, monaco) => {
        if (defaultLanguage !== "typescript") return;
        addTypes(monaco);
        loadEsToolkitTypes(monaco);
      }}
      height="300px"
      value={value}
      defaultValue={defaultValue ?? ""}
      onChange={onChange}
      options={{
        minimap: {
          enabled: false,
        },
      }}
    />
  );
}
