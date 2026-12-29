import { useQueryClient } from "@tanstack/react-query";
import { Button, ChevronDown, Menu } from "@/design-system";

export function UserMenu() {
  const queryClient = useQueryClient();

  const signOut = async () => {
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
      width={180}
      trigger={
        <Button variant="subtle" trailingIcon={ChevronDown}>
          User
        </Button>
      }
      items={[
        { label: "Manage user", to: "/user-management" },
        { label: "Sign out", onSelect: signOut },
      ]}
    />
  );
}
