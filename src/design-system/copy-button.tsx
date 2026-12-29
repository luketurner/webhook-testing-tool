import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { copyToClipboard } from "@/util/clipboard";
import { Button } from "./button";
import { IconButton } from "./icon-button";
import { toast } from "./toast";

export interface CopyButtonProps {
  /** The text to copy, or a function that builds it when pressed. */
  value: string | (() => string);
  /** Shown as text when given; otherwise an icon button named "Copy". */
  label?: string;
  /** Toast shown after copying. Without it the button says "Copied". */
  successMessage?: string;
}

export function CopyButton({ value, label, successMessage }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    const text = typeof value === "function" ? value() : value;
    if (!(await copyToClipboard(text))) {
      toast.error("Failed to copy to clipboard");
      return;
    }
    if (successMessage) toast.success(successMessage);
    setCopied(true);
  };

  if (!label) {
    return (
      <IconButton
        label={copied ? "Copied" : "Copy"}
        icon={copied ? Check : Copy}
        onPress={handleCopy}
      />
    );
  }
  return (
    <Button size="sm" icon={copied ? Check : Copy} onPress={handleCopy}>
      {copied ? "Copied" : label}
    </Button>
  );
}
