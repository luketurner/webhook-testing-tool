import { Copy, Download, Maximize2 } from "lucide-react";
import { IconButton, Row, toast } from "@/design-system";
import { copyToClipboard } from "@/util/clipboard";
import { getExtensionFromMimeType } from "@/util/mime";

interface PayloadActionsProps {
  content: string;
  decoded: string;
  title: string;
  requestId: string;
  contentType?: string;
  onExpand?: () => void;
}

/** Copy, download and open-in-modal for a payload. */
export function PayloadActions({
  content,
  decoded,
  title,
  requestId,
  contentType,
  onExpand,
}: PayloadActionsProps) {
  const handleDownload = async () => {
    // Turn base64 into a Blob with browser APIs only (no Buffer)
    const blob = await (
      await fetch(`data:${contentType};base64,${content}`)
    ).blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const extension = getExtensionFromMimeType(contentType || "");
    link.download = `${requestId}-${title.toLowerCase().replace(/\s+/g, "-")}${extension}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopy = async () => {
    if (await copyToClipboard(decoded)) {
      toast.success(`${title} copied to clipboard`);
    } else {
      toast.error("Failed to copy to clipboard");
    }
  };

  return (
    <Row gap={1}>
      <IconButton label={`Copy ${title}`} icon={Copy} onPress={handleCopy} />
      <IconButton
        label={`Download ${title}`}
        icon={Download}
        onPress={handleDownload}
      />
      {onExpand && (
        <IconButton label="Open in modal" icon={Maximize2} onPress={onExpand} />
      )}
    </Row>
  );
}
