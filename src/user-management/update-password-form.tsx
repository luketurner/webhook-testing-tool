import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { passwordResetSchema, type PasswordResetInput } from "./schemas";
import {
  Button,
  Form,
  FormActions,
  FormTextField,
  toast,
} from "@/design-system";
import { useState } from "react";

// T043: Password Reset Form Component
// T044: Form submit handler with loading state
// Uses React Hook Form with mode: "onBlur"
// Three fields: currentPassword, newPassword, confirmPassword

interface UpdatePasswordFormProps {
  onPasswordUpdated: () => void;
}

export function UpdatePasswordForm({
  onPasswordUpdated,
}: UpdatePasswordFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<PasswordResetInput>({
    resolver: zodResolver(passwordResetSchema),
    mode: "onBlur",
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(data: PasswordResetInput) {
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/user/password", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        toast.error(result.error || "Failed to update password");
        return;
      }

      toast.success("Password updated successfully");

      // Reset form
      form.reset();

      // Notify parent
      onPasswordUpdated();
    } catch (error) {
      toast.error("An unexpected error occurred");
      console.error("Password update error:", error);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Form form={form} onSubmit={onSubmit}>
      <FormTextField
        name="currentPassword"
        label="Current Password"
        type="password"
        placeholder="Enter current password"
        description="Enter your current password for verification"
        disabled={isSubmitting}
        data-testid="current-password-input"
      />
      <FormTextField
        name="newPassword"
        label="New Password"
        type="password"
        placeholder="Enter new password"
        description="Must be at least 8 characters. Supports unicode and emoji."
        disabled={isSubmitting}
        data-testid="new-password-input"
      />
      <FormTextField
        name="confirmPassword"
        label="Confirm New Password"
        type="password"
        placeholder="Confirm new password"
        description="Re-enter your new password"
        disabled={isSubmitting}
        data-testid="confirm-password-input"
      />
      <FormActions>
        <Button
          type="submit"
          variant="primary"
          loading={isSubmitting}
          disabled={!form.formState.isDirty}
          data-testid="password-submit-button"
        >
          {isSubmitting ? "Updating..." : "Update Password"}
        </Button>
      </FormActions>
    </Form>
  );
}
