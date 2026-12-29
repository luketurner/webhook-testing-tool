import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { Menu, UtilityButton } from "@/design-system";

export function UserMenu() {
  const queryClient = useQueryClient();

  const handleSignOut = useCallback(async () => {
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (response.ok) {
        // The SessionProvider shows the login form once the session is gone
        await queryClient.invalidateQueries({ queryKey: ["session"] });
      }
    } catch (error) {
      console.error("Sign out error:", error);
    }
  }, [queryClient]);

  return (
    <Menu
      trigger={<UtilityButton>User</UtilityButton>}
      items={[
        { label: "Manage user", to: "/user-management" },
        { label: "Sign out", onSelect: handleSignOut },
      ]}
    />
  );
}
