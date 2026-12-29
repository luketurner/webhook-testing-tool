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

export function manualPageTitle(page: string): string {
  if (page === "home") return "About";
  for (const section of manualSections) {
    const match = section.pages.find(([slug]) => slug === page);
    if (match) return match[1];
  }
  return "Manual";
}
