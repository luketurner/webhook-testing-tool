import { useState } from "react";
import {
  Button,
  ErrorMessage,
  PublicPage,
  Stack,
  TextField,
} from "@/design-system";
import { useSession } from "./session-provider";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { refetch } = useSession();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/sign-in", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ email, password }),
      });

      if (response.ok) {
        // Refetch session after successful login
        refetch();
      } else {
        const data = await response.json();
        setError(data.error || "Login failed");
      }
    } catch (err) {
      setError("Network error occurred");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <PublicPage title="Sign in">
      <form onSubmit={handleSubmit}>
        <Stack gap="md">
          <TextField
            id="email"
            label="Email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={setEmail}
            required
          />
          <TextField
            id="password"
            label="Password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={setPassword}
            required
          />
          {error && <ErrorMessage error={error} />}
          <Button type="submit" variant="primary" fullWidth loading={isLoading}>
            Sign in
          </Button>
        </Stack>
      </form>
    </PublicPage>
  );
}
