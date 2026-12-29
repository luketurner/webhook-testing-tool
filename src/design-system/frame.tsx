/** A sandboxed iframe for untrusted documents (rendered email). */
export function Frame({
  title,
  srcDoc,
  sandbox,
}: {
  title: string;
  srcDoc: string;
  sandbox: string;
}) {
  return (
    <iframe
      title={title}
      sandbox={sandbox}
      referrerPolicy="no-referrer"
      srcDoc={srcDoc}
      className="wtt-frame"
    />
  );
}
