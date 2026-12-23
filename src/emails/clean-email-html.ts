// Mutating markup needs one extra pass per trick it layers. Real mail needs none.
const MAX_PASSES = 5;

const REMOVED_ELEMENTS =
  'iframe, frame, template, animate, set, base, meta[name="referrer" i], meta[http-equiv="refresh" i], link:not([rel="stylesheet" i])';
const LINK_REL = "noopener noreferrer";
const MATHML_NAMESPACE = "http://www.w3.org/1998/Math/MathML";

/**
 * For a link to another part of the same email, returns the href that scrolls
 * there. A bare "#section" resolves against the dashboard's URL, which a srcdoc
 * document inherits as its base, so it would load the dashboard instead.
 */
export function inPageHref(href: string): string | null {
  // As the URL parser does, ignore tabs, newlines and leading C0/space.
  const url = href.replace(/[\t\n\r]/g, "").replace(/^[\u0000-\u0020]+/, "");
  const fragment = /^(?:about:srcdoc)?(#.*)$/.exec(url)?.[1];
  return fragment === undefined ? null : `about:srcdoc${fragment}`;
}

/** Sets or, given null, removes an attribute. Returns whether it changed. */
function updateAttribute(
  element: Element,
  name: string,
  value: string | null,
): boolean {
  if (element.getAttribute(name) === value) return false;
  if (value === null) element.removeAttribute(name);
  else element.setAttribute(name, value);
  return true;
}

/** Removes what isn't allowed. Returns whether anything had to change. */
function cleanDocument(doc: Document): boolean {
  let changed = false;
  for (const element of doc.querySelectorAll(REMOVED_ELEMENTS)) {
    element.remove();
    changed = true;
  }
  // A <form>'s controls shadow its own properties by name (removeAttribute,
  // namespaceURI...), so where an element may be a form, use the prototype's.
  for (const element of doc.querySelectorAll("[referrerpolicy]")) {
    Element.prototype.removeAttribute.call(element, "referrerpolicy");
    changed = true;
  }
  for (const element of doc.querySelectorAll("*")) {
    const namespace = Reflect.get(Element.prototype, "namespaceURI", element);
    if (namespace !== MATHML_NAMESPACE) continue;
    for (const name of ["href", "xlink:href"]) {
      if (updateAttribute(element, name, null)) changed = true;
    }
  }
  for (const link of doc.querySelectorAll("a, area")) {
    // SVG links may use xlink:href, which a plain href overrides.
    const href =
      link.getAttribute("href") ??
      (link.namespaceURI === "http://www.w3.org/2000/svg"
        ? link.getAttribute("xlink:href")
        : null);
    const inPage = href === null ? null : inPageHref(href);
    if (inPage !== null && updateAttribute(link, "href", inPage)) {
      changed = true;
    }
    // Only in-page links may open inside the iframe.
    const target = inPage === null ? "_blank" : null;
    if (updateAttribute(link, "target", target)) changed = true;
    if (updateAttribute(link, "rel", LINK_REL)) changed = true;
  }
  return changed;
}

/**
 * Removes the few things in an email's HTML that the iframe's sandbox and
 * content security policy don't cover (browser only, since it needs DOMParser):
 *
 * - Links that would open inside the iframe, or tell the site they lead to
 *   where they were clicked. Links within the email are pointed back at it.
 * - SVG <animate> and <set>, which can change a link's target or href after it
 *   has been checked.
 * - Links on MathML elements, which some browsers follow on any element.
 * - Elements that make the browser contact a server without fetching anything,
 *   such as <link rel="preconnect">. Frames are among them: the policy blocks
 *   what they would load, but Chromium has connected by then.
 * - <template> elements. querySelectorAll doesn't look inside them, yet one with
 *   shadowrootmode becomes live shadow DOM when the iframe parses the document.
 *
 * AIDEV-NOTE: Serialized HTML doesn't always parse back into the same tree, so
 * the iframe could see elements that the first pass didn't. Output is only
 * returned once parsing it turns up nothing to change.
 */
export function cleanEmailHtml(html: string): string {
  let cleaned = html;
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    // The doctype makes this parse the way the iframe's document does.
    const doc = new DOMParser().parseFromString(
      `<!DOCTYPE html>${cleaned}`,
      "text/html",
    );
    const changed = cleanDocument(doc);
    if (pass > 0 && !changed) return cleaned;
    cleaned = doc.documentElement.outerHTML;
  }
  return "";
}
