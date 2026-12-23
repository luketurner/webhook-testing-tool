import { Download } from "lucide-react";
import { EmptyState } from "@/components/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatByteSize } from "@/util/byte-size";
import type { EmailDetail } from "./schema";

export function AttachmentsTable({ email }: { email: EmailDetail }) {
  if (email.attachments.length === 0) {
    return <EmptyState message="This email has no attachments." />;
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Type</TableHead>
          <TableHead>Size</TableHead>
          <TableHead />
        </TableRow>
      </TableHeader>
      <TableBody>
        {email.attachments.map((attachment) => (
          <TableRow key={attachment.index}>
            <TableCell className="whitespace-normal wrap-anywhere">
              {attachment.filename ?? <em>unnamed</em>}
              {attachment.inline && (
                <Badge variant="secondary" className="ml-2">
                  Inline
                </Badge>
              )}
            </TableCell>
            <TableCell className="font-mono text-xs">
              {attachment.content_type}
            </TableCell>
            <TableCell>{formatByteSize(attachment.size)}</TableCell>
            <TableCell className="text-right">
              <Button variant="outline" size="sm" asChild>
                <a
                  href={`/api/emails/${email.id}/attachments/${attachment.index}`}
                  download
                >
                  <Download className="h-4 w-4" />
                  Download
                </a>
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
