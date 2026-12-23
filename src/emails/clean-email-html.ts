/**
 * Removes the few things in an email's HTML that the iframe's sandbox and
 * content security policy don't cover (browser only, since it needs DOMParser):
 *
 * - Links that would open inside the iframe, or tell the site they lead to
 *   where they were clicked.
 * - Elements that make the browser contact a server without fetching anything,
 *   such as <link rel="preconnect">.
 */
export function cleanEmailHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");

  for (const element of doc.querySelectorAll(
    'base, meta[name="referrer" i], meta[http-equiv="refresh" i], link:not([rel="stylesheet" i])',
  )) {
    element.remove();
  }
  for (const element of doc.querySelectorAll("[referrerpolicy]")) {
    element.removeAttribute("referrerpolicy");
  }
  for (const link of doc.querySelectorAll("a, area")) {
    link.setAttribute("target", "_blank");
    link.setAttribute("rel", "noopener noreferrer");
  }

  return doc.documentElement.outerHTML;
}
