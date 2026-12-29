import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/auth/session-provider";
import {
  ErrorMessage,
  KeyValueList,
  Page,
  Section,
  Skeleton,
} from "@/design-system";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { UpdateEmailForm } from "./update-email-form";
import { UpdatePasswordForm } from "./update-password-form";
import { AuthorizedApplications } from "./authorized-applications";

// T017: User Management Page Component
// Displays user profile with email and account creation date
// Handles session expiration per FR-020, FR-021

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
    // When session expires, the API returns 401 or 500 with "Authentication required" error
    // The SessionProvider at the app level will automatically redirect to login
    // when session becomes invalid. This error will trigger a refetch of session state,
    // causing the SessionProvider to show the LoginForm fallback.
    const error = await response
      .json()
      .catch(() => ({ error: "Unknown error" }));
    throw new Error(error.error || `HTTP ${response.status}`);
  }

  return response.json();
}

export function UserManagementPage() {
  const { session, refetch: refetchSession } = useSession();
  const navigate = useNavigate();
  const [currentEmail, setCurrentEmail] = useState("");

  const {
    data: profile,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["user-profile"],
    queryFn: fetchUserProfile,
    retry: false,
    staleTime: 1 * 60 * 1000, // 1 minute
  });

  // Update currentEmail when profile loads
  useEffect(() => {
    if (profile?.user.email) {
      setCurrentEmail(profile.user.email);
    }
  }, [profile]);

  // FR-020, FR-021: Handle session expiration
  useEffect(() => {
    if (error) {
      // Trigger session refetch which will show login form if session expired
      refetchSession();
    }
  }, [error, refetchSession]);

  if (isLoading) {
    return (
      <Page title="User management">
        <Skeleton lines={4} height={24} />
      </Page>
    );
  }

  if (error) {
    return (
      <Page title="User management">
        <ErrorMessage
          title="Failed to load user profile. Please try again."
          error={error}
        />
      </Page>
    );
  }

  const formattedDate = profile?.user.createdAt
    ? new Date(profile.user.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Unknown";

  return (
    <Page title="User management">
      <Section title="Profile">
        <KeyValueList
          items={[
            {
              label: "Name",
              value: profile?.user.name,
              "data-testid": "user-name",
            },
            {
              label: "Email address",
              value: profile?.user.email,
              "data-testid": "user-email",
            },
            {
              label: "Account created",
              value: formattedDate,
              "data-testid": "user-created-at",
            },
          ]}
        />
      </Section>
      <Section title="Update email address">
        {profile && (
          <UpdateEmailForm
            currentEmail={currentEmail}
            onEmailUpdated={setCurrentEmail}
          />
        )}
      </Section>
      <Section title="Change password">
        {profile && (
          <UpdatePasswordForm
            onPasswordUpdated={() => {
              // The session stays valid after a password change.
            }}
          />
        )}
      </Section>
      <AuthorizedApplications />
    </Page>
  );
}
