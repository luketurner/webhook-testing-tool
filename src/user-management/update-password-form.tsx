import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { passwordResetSchema, type PasswordResetInput } from "./schemas";
import {
  Button,
  Form,
  FormActions,
  FormField,
  TextField,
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

  const fields = [
    {
      name: "currentPassword",
      label: "Current password",
      placeholder: "Enter current password",
      description: "Enter your current password for verification",
      testId: "current-password-input",
    },
    {
      name: "newPassword",
      label: "New password",
      placeholder: "Enter new password",
      description: "Must be at least 8 characters. Supports unicode and emoji.",
      testId: "new-password-input",
    },
    {
      name: "confirmPassword",
      label: "Confirm new password",
      placeholder: "Confirm new password",
      description: "Re-enter your new password",
      testId: "confirm-password-input",
    },
  ] as const;

  return (
    <Form form={form} onSubmit={onSubmit}>
      {fields.map(({ name, label, placeholder, description, testId }) => (
        <FormField
          key={name}
          control={form.control}
          name={name}
          label={label}
          description={description}
          render={(field, id) => (
            <TextField
              {...field}
              id={id}
              type="password"
              placeholder={placeholder}
              disabled={isSubmitting}
              data-testid={testId}
            />
          )}
        />
      ))}
      <FormActions>
        <Button
          type="submit"
          variant="primary"
          loading={isSubmitting}
          disabled={!form.formState.isDirty}
          data-testid="password-submit-button"
        >
          Update password
        </Button>
      </FormActions>
    </Form>
  );
}
