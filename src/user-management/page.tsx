import { useQuery } from "@tanstack/react-query";
import { useSession } from "@/auth/session-provider";
import {
  ErrorMessage,
  KeyValueList,
  Page,
  Section,
  Skeleton,
  Text,
} from "@/design-system";
import { useEffect, useState } from "react";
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

  const frame = (children: React.ReactNode) => (
    <Page
      title="User Management"
      status={
        <Text tone="muted">Manage your account settings and credentials</Text>
      }
      narrow
    >
      {children}
    </Page>
  );

  if (isLoading) {
    return frame(
      <Section title="Profile Information">
        <Skeleton height={40} />
        <Skeleton height={40} />
      </Section>,
    );
  }

  if (error) {
    return frame(
      <ErrorMessage
        title="Failed to load user profile. Please try again."
        error={error instanceof Error ? error.message : "Unknown error"}
      />,
    );
  }

  const formattedDate = profile?.user.createdAt
    ? new Date(profile.user.createdAt).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : "Unknown";

  return frame(
    <>
      {/* T020: Profile Display UI */}
      <Section title="Profile Information">
        <KeyValueList
          items={[
            {
              label: "Name",
              value: <span data-testid="user-name">{profile?.user.name}</span>,
            },
            {
              label: "Email Address",
              value: (
                <span data-testid="user-email">{profile?.user.email}</span>
              ),
            },
            {
              label: "Account Created",
              value: <span data-testid="user-created-at">{formattedDate}</span>,
            },
          ]}
        />
      </Section>

      {/* T032: Email Update Form */}
      <Section title="Update Email Address">
        {profile && (
          <UpdateEmailForm
            currentEmail={currentEmail}
            onEmailUpdated={(newEmail) => setCurrentEmail(newEmail)}
          />
        )}
      </Section>

      {/* T045: Password Reset Form */}
      <Section title="Change Password">
        {profile && (
          <UpdatePasswordForm
            onPasswordUpdated={() => {
              // Session remains valid (no forced logout per requirements)
            }}
          />
        )}
      </Section>

      {/* OAuth authorized applications (MCP clients) */}
      <AuthorizedApplications />
    </>,
  );
}
