import "@/server-only";
import type { RequestHandler } from "express";

// ACME tokens only use the base64url alphabet (RFC 8555, section 8.3).
const TOKEN_PATTERN = /^[A-Za-z0-9_-]+$/;

/**
 * Builds the handler for ACME HTTP-01 challenge requests.
 *
 * The token comes from the request, so anything that isn't a well-formed ACME
 * token is rejected before it's looked up or logged.
 */
export function createAcmeChallengeHandler(
  getChallengeResponse: (token: string) => string | undefined,
): RequestHandler<{ token: string }> {
  return (req, res) => {
    const { token } = req.params;

    if (!TOKEN_PATTERN.test(token)) {
      res.status(404).send("Not found");
      return;
    }

    const keyAuthorization = getChallengeResponse(token);

    // AIDEV-NOTE: TOKEN_PATTERN already makes the token safe to log, but
    // CodeQL's js/log-injection query only recognizes JSON.stringify.
    if (keyAuthorization) {
      console.log(`Serving ACME challenge for token: ${JSON.stringify(token)}`);
      res.set("Content-Type", "text/plain");
      res.send(keyAuthorization);
    } else {
      console.warn(
        `No ACME challenge found for token: ${JSON.stringify(token)}`,
      );
      res.status(404).send("Not found");
    }
  };
}
