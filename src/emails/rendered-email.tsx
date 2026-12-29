import { useMemo, useState } from "react";
import { Button, EmptyState, Frame, Notice, Stack } from "@/design-system";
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
    return <EmptyState title="This email's body couldn't be displayed." />;
  }
  if (!srcDoc) {
    return <EmptyState title="This email has no body to display." />;
  }

  return (
    <Stack gap={3}>
      {email.html && !allowRemote && (
        <Notice
          action={
            <Button size="sm" onPress={() => setAllowRemote(true)}>
              Load remote content
            </Button>
          }
        >
          Remote content, such as images hosted on other servers, is blocked.
        </Notice>
      )}
      <Frame
        title="Rendered email"
        sandbox={EMAIL_SANDBOX}
        referrerPolicy="no-referrer"
        srcDoc={srcDoc}
      />
    </Stack>
  );
}
