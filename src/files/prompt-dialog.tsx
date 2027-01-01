import { useEffect, useState } from "react";
import { Button, Dialog, TextField } from "@/design-system";
import { getErrorMessage } from "@/util/error-message";

interface PromptDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  label: string;
  description?: string;
  initialValue: string;
  confirmLabel: string;
  /** Rejects with a message to show under the field. */
  onSubmit: (value: string) => Promise<unknown>;
}

/** Asks for one line of text, e.g. a path or a content type. */
export function PromptDialog({
  open,
  onOpenChange,
  title,
  label,
  description,
  initialValue,
  confirmLabel,
  onSubmit,
}: PromptDialogProps) {
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (open) {
      setValue(initialValue);
      setError(null);
    }
  }, [open, initialValue]);

  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      await onSubmit(value.trim());
      onOpenChange(false);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <Button onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            variant="primary"
            loading={pending}
            disabled={!value.trim()}
            onClick={submit}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <TextField
        label={label}
        value={value}
        onChange={(next) => setValue(next)}
        error={error}
        mono
        onKeyDown={(event) => {
          if (event.key === "Enter" && value.trim()) {
            event.preventDefault();
            submit();
          }
        }}
        data-testid="prompt-dialog-input"
      />
    </Dialog>
  );
}
