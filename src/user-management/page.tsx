import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { useSession } from "@/auth/session-provider";
import {
  ErrorMessage,
  KeyValueList,
  Page,
  PageSkeleton,
  Section,
} from "@/design-system";
import { AuthorizedApplications } from "./authorized-applications";
import { UpdateEmailForm } from "./update-email-form";
import { UpdatePasswordForm } from "./update-password-form";

interface UserProfile {
  success: boolean;
  user: {
    id: string;
    email: string;
    name: string;
    createdAt: number;
  };
}

async function fetchUserProfile(): Promise<UserProfile> {
  const response = await fetch("/api/user/profile", {
    credentials: "include",
  });
  if (!response.ok) {
    // AIDEV-NOTE: Session expiration handling (FR-020, FR-021)
    // When the session expires the API returns 401 or 500 with an
    // "Authentication required" error. The error triggers a session refetch
    // (below), and the SessionProvider then shows the LoginForm fallback.
    const error = await response
      .json()
      .catch(() => ({ error: "Unknown error" }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }
  return response.json();
}

export function UserManagementPage() {
  const { refetch: refetchSession } = useSession();
  const [currentEmail, setCurrentEmail] = useState("");
  const {
    data: profile,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["user-profile"],
    queryFn: fetchUserProfile,
    retry: false,
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    if (profile?.user.email) setCurrentEmail(profile.user.email);
  }, [profile]);

  // FR-020, FR-021: a failed load may mean the session expired
  useEffect(() => {
    if (error) refetchSession();
  }, [error, refetchSession]);

  if (isLoading) return <PageSkeleton />;

  if (error || !profile) {
    return (
      <Page title="User management" narrow>
        <ErrorMessage
          error={`Failed to load your profile: ${
            error instanceof Error ? error.message : "Unknown error"
          }`}
        />
      </Page>
    );
  }

  const createdAt = profile.user.createdAt
    ? new Date(profile.user.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Unknown";

  return (
    <Page title="User management" narrow>
      <Section title="Profile" level={2}>
        <KeyValueList
          items={[
            {
              label: "Name",
              value: <span data-testid="user-name">{profile.user.name}</span>,
            },
            {
              label: "Email",
              value: <span data-testid="user-email">{profile.user.email}</span>,
            },
            {
              label: "Account created",
              value: <span data-testid="user-created-at">{createdAt}</span>,
            },
          ]}
        />
      </Section>
      <Section title="Change email" level={2}>
        <UpdateEmailForm
          currentEmail={currentEmail || profile.user.email}
          onEmailUpdated={setCurrentEmail}
        />
      </Section>
      <Section title="Change password" level={2}>
        <UpdatePasswordForm onPasswordUpdated={() => {}} />
      </Section>
      <Section title="Authorized applications" level={2}>
        <AuthorizedApplications />
      </Section>
    </Page>
  );
}
