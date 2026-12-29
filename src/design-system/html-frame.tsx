interface HtmlFrameProps {
  title: string;
  srcDoc: string;
  sandbox: string;
}

/**
 * A sandboxed document such as a rendered email. Keeps a white page of its
 * own: email HTML assumes a light background.
 */
export function HtmlFrame({ title, srcDoc, sandbox }: HtmlFrameProps) {
  return (
    <iframe
      title={title}
      sandbox={sandbox}
      referrerPolicy="no-referrer"
      srcDoc={srcDoc}
      className="h-[70vh] w-full border border-rule bg-white"
    />
  );
}
