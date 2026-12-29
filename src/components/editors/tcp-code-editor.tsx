import {
  CodeEditor,
  registerEditorTypes,
  type CodeEditorProps,
} from "@/design-system";
import { loadEsToolkitTypes } from "@/handler-runtime/load-es-toolkit-types";

// AIDEV-NOTE: Type declarations for the TCP handler execution context
registerEditorTypes(`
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

    // Promise-related helpers
    declare var sleep: (ms: number) => Promise<void>;

    // Base64 encoding/decoding functions
    declare function btoa(data: string): string;
    declare function atob(data: string): string;
    `);

export function TcpCodeEditor({
  language = "typescript",
  ...props
}: Omit<CodeEditorProps, "onMount">) {
  return (
    <CodeEditor
      {...props}
      language={language}
      onMount={(_editor, monaco) => {
        if (language === "typescript") loadEsToolkitTypes(monaco);
      }}
    />
  );
}
