import type { HTMLAttributeReferrerPolicy } from "react";

/** A bordered iframe for sandboxed documents, such as a rendered email. */
export function Frame({
  title,
  srcDoc,
  sandbox,
  referrerPolicy,
}: {
  title: string;
  srcDoc: string;
  sandbox: string;
  referrerPolicy?: HTMLAttributeReferrerPolicy;
}) {
  return (
    <iframe
      title={title}
      sandbox={sandbox}
      referrerPolicy={referrerPolicy}
      srcDoc={srcDoc}
      className="h-[70vh] w-full border border-ink bg-white"
    />
  );
}
