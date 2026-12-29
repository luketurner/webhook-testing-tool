import { useQueryClient } from "@tanstack/react-query";
import { Menu, RailButton } from "@/design-system";

export function UserMenu() {
  const queryClient = useQueryClient();

  const handleSignOut = async () => {
    try {
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      if (response.ok) {
        // The SessionProvider shows the login form once the session is gone.
        await queryClient.invalidateQueries({ queryKey: ["session"] });
      }
    } catch (error) {
      console.error("Sign out error:", error);
    }
  };

  return (
    <Menu
      placement="right-end"
      trigger={<RailButton icon="user" text="User" />}
      items={[
        { label: "Manage user", icon: "cog", to: "/user-management" },
        { label: "Sign out", icon: "log-out", onSelect: handleSignOut },
      ]}
    />
  );
}
