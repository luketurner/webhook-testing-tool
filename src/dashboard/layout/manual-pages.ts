export const MANUAL_SECTIONS: { label: string; pages: [string, string][] }[] = [
  {
    label: "Receiving traffic",
    pages: [
      ["webhook-server", "Webhook server"],
      ["tls", "TLS"],
      ["http2", "HTTP/2"],
      ["tcp-connections", "TCP connections"],
      ["emails", "Emails"],
    ],
  },
  {
    label: "Working with requests",
    pages: [
      ["sending-requests", "Sending requests"],
      ["inspecting-requests", "Inspecting requests"],
    ],
  },
  {
    label: "Writing responses",
    pages: [
      ["handlers", "Handlers"],
      ["tcp-handlers", "TCP handlers"],
      ["files", "Files"],
    ],
  },
  {
    label: "Reference",
    pages: [
      ["configuration", "Configuration"],
      ["cli", "Admin CLI"],
      ["mcp", "MCP server"],
    ],
  },
];
