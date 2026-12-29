import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Button,
  DataTable,
  ErrorMessage,
  Inline,
  PublicPage,
  Section,
  Text,
} from "@/design-system";

interface PublicClient {
  client_id: string;
  client_name?: string;
  client_uri?: string;
  logo_uri?: string;
}

const SCOPE_DESCRIPTIONS: Record<string, string> = {
  openid: "Confirm your identity",
  profile: "Read your profile information",
  email: "Read your email address",
  offline_access: "Keep access when you are offline",
};

// The OAuth authorize endpoint redirects here (for both login and consent
// prompts) by string-concatenating the signed query onto the page URL. With
// hash routing the params usually land inside the fragment
// (/#/oauth/consent?...), but read the regular query string too in case a
// client or proxy rewrites the URL.
function getOAuthQuery(): URLSearchParams {
  const hash = window.location.hash;
  const hashQueryIndex = hash.indexOf("?");
  const hashQuery =
    hashQueryIndex >= 0 ? hash.slice(hashQueryIndex + 1) : undefined;
  const searchQuery = window.location.search.slice(1) || undefined;

  const params = new URLSearchParams(hashQuery ?? searchQuery ?? "");
  if (hashQuery && searchQuery) {
    for (const [key, value] of new URLSearchParams(searchQuery)) {
      if (!params.has(key)) params.append(key, value);
    }
  }
  return params;
}

async function fetchPublicClient(clientId: string): Promise<PublicClient> {
  const response = await fetch(
    `/api/auth/oauth2/public-client?client_id=${encodeURIComponent(clientId)}`,
    { credentials: "include" },
  );
  if (!response.ok) {
    throw new Error("Failed to load application details");
  }
  return response.json();
}

export function OAuthConsentPage() {
  // Captured once on mount; the signed query must be replayed verbatim
  const [oauthQuery] = useState(getOAuthQuery);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clientId = oauthQuery.get("client_id");
  const scopes = (oauthQuery.get("scope") ?? "").split(" ").filter(Boolean);

  const { data: client } = useQuery({
    queryKey: ["oauth-public-client", clientId],
    queryFn: () => fetchPublicClient(clientId!),
    enabled: !!clientId,
    retry: false,
  });

  const submitConsent = async (accept: boolean) => {
    setIsSubmitting(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/oauth2/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ accept, oauth_query: oauthQuery.toString() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(
          data.error_description || data.message || "Authorization failed",
        );
      }
      const redirectUri = data.url ?? data.redirect_uri;
      if (typeof redirectUri !== "string") {
        throw new Error("Authorization did not return a redirect URI");
      }
      window.location.href = redirectUri;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authorization failed");
      setIsSubmitting(false);
    }
  };

  if (!clientId) {
    return (
      <PublicPage
        title="Invalid authorization request"
        description="This page handles application authorization requests, but the request parameters are missing. Start the authorization flow from the application you want to connect."
      />
    );
  }

  const clientName = client?.client_name || clientId;

  return (
    <PublicPage
      title="Authorize application"
      description={
        <>
          <strong>{clientName}</strong> is requesting access to your Webhook
          Testing Tool account.
        </>
      }
    >
      <div data-testid="oauth-consent-card">
        {client?.client_uri && (
          <Text muted breakAll>
            {client.client_uri}
          </Text>
        )}
        <Section title="Requested permissions">
          {scopes.length > 0 ? (
            <DataTable
              hideHeader
              rows={scopes}
              columns={[
                {
                  key: "scope",
                  header: "Scope",
                  mono: true,
                  render: (scope) => scope,
                },
                {
                  key: "description",
                  header: "Description",
                  render: (scope) => SCOPE_DESCRIPTIONS[scope] ?? "",
                },
              ]}
            />
          ) : (
            <Text muted>Full access to the connected account</Text>
          )}
        </Section>
        <Section>
          <Text muted>
            This grants the application access to the MCP server, including
            captured requests, TCP connections, emails, and webhook handlers.
          </Text>
        </Section>
        {error && <ErrorMessage error={error} />}
        <Section>
          <Inline gap="sm">
            <Button
              variant="primary"
              loading={isSubmitting}
              onClick={() => submitConsent(true)}
              data-testid="oauth-consent-accept"
            >
              Authorize
            </Button>
            <Button
              disabled={isSubmitting}
              onClick={() => submitConsent(false)}
              data-testid="oauth-consent-deny"
            >
              Deny
            </Button>
          </Inline>
        </Section>
      </div>
    </PublicPage>
  );
}
