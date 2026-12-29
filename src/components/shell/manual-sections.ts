/** Manual pages offered in the Documentation menu, grouped as in the manual. */
export const manualSections: { label: string; pages: [string, string][] }[] = [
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
