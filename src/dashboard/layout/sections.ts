export type SectionId =
  | "requests"
  | "handlers"
  | "tcp-connections"
  | "tcp-handler"
  | "emails"
  | "files";

export interface SectionDefinition {
  id: SectionId;
  label: string;
  /** Where the section's header tab links to. */
  route: string;
}

export const SECTIONS: SectionDefinition[] = [
  { id: "requests", label: "Requests", route: "/requests" },
  { id: "handlers", label: "Handlers", route: "/handlers" },
  {
    id: "tcp-connections",
    label: "TCP Connections",
    route: "/tcp-connections",
  },
  { id: "tcp-handler", label: "TCP Handler", route: "/tcp-handler" },
  { id: "emails", label: "Emails", route: "/emails" },
  { id: "files", label: "Files", route: "/files" },
];

/** The section that owns a route; null keeps whatever list is showing. */
export function sectionForPath(path: string): SectionId | null {
  if (path.startsWith("/handlers")) return "handlers";
  if (path.startsWith("/tcp-connections")) return "tcp-connections";
  if (path === "/tcp-handler") return "tcp-handler";
  if (path.startsWith("/emails")) return "emails";
  if (path === "/files") return "files";
  if (path.startsWith("/requests") || path === "/") return "requests";
  return null;
}
