import { useMemo, useState } from "react";
import { ImageOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { cleanEmailHtml } from "./clean-email-html";
import { buildEmailDocument, EMAIL_SANDBOX } from "./render-document";
import type { EmailDetail } from "./schema";

/** Shows an email roughly as a mail client would. */
export function RenderedEmail({ email }: { email: EmailDetail }) {
  const [allowRemote, setAllowRemote] = useState(false);
  const html = email.html ?? email.text_as_html;

  // null if cleaning failed. The uncleaned HTML must never be displayed.
  const srcDoc = useMemo(() => {
    if (!html) return "";
    try {
      return buildEmailDocument(cleanEmailHtml(html), { allowRemote });
    } catch (error) {
      console.error("Failed to clean email HTML:", error);
      return null;
    }
  }, [html, allowRemote]);

  if (srcDoc === null) {
    return <EmptyState message="This email's body couldn't be displayed." />;
  }
  if (!srcDoc) {
    return <EmptyState message="This email has no body to display." />;
  }

  return (
    <div className="space-y-2">
      {email.html && !allowRemote && (
        <div className="flex items-center justify-between gap-4 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          <span className="flex items-center gap-2">
            <ImageOff className="h-4 w-4" />
            Remote content, such as images hosted on other servers, is blocked.
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setAllowRemote(true)}
          >
            Load remote content
          </Button>
        </div>
      )}
      <iframe
        title="Rendered email"
        sandbox={EMAIL_SANDBOX}
        referrerPolicy="no-referrer"
        srcDoc={srcDoc}
        className="h-[70vh] w-full rounded-lg border bg-white"
      />
    </div>
  );
}
