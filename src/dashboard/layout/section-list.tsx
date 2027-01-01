import { EmailList } from "@/emails/email-list";
import { FileList } from "@/files/file-list";
import { HandlerList } from "@/handlers/handler-list";
import { RequestList } from "@/request-events/request-list";
import { TcpConnectionList } from "@/tcp-connections/tcp-connection-list";
import type { SectionId } from "./sections";

/** The list pane for a section. TCP Handler shows the connections list. */
export function SectionList({ section }: { section: SectionId }) {
  switch (section) {
    case "requests":
      return <RequestList />;
    case "handlers":
      return <HandlerList />;
    case "emails":
      return <EmailList />;
    case "files":
      return <FileList />;
    default:
      return <TcpConnectionList />;
  }
}
