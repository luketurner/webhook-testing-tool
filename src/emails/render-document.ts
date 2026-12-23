/**
 * Builds the document an email's HTML body is displayed in, for use as the
 * `srcdoc` of an iframe with EMAIL_SANDBOX.
 *
 * AIDEV-NOTE: Emails are untrusted. The sandbox stops scripts, forms and access
 * to the dashboard's origin; the content security policy decides what may be
 * fetched. The policy has to come before any of the email's own markup, since a
 * <meta> policy only covers what follows it. An email can add policies of its
 * own, but those can only restrict further.
 */
export const EMAIL_SANDBOX = "allow-popups allow-popups-to-escape-sandbox";

export function emailContentSecurityPolicy(allowRemote: boolean): string {
  const remote = allowRemote ? " http: https:" : "";
  return [
    "default-src 'none'",
    `img-src data:${remote}`,
    `font-src data:${remote}`,
    `style-src 'unsafe-inline'${remote}`,
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
}

export function buildEmailDocument(
  html: string,
  { allowRemote }: { allowRemote: boolean },
): string {
  return [
    "<!DOCTYPE html>",
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${emailContentSecurityPolicy(allowRemote)}">`,
    '<meta name="referrer" content="no-referrer">',
    '<meta http-equiv="x-dns-prefetch-control" content="off">',
    html,
  ].join("\n");
}
