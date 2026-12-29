import { useState } from "react";
import { copyToClipboard } from "@/util/clipboard";
import { Button } from "./button";
import { IconButton } from "./icon-button";
import { Check, Copy } from "./icons";
import { toast } from "./toast";

interface CopyButtonProps {
  value: string | (() => string);
  /** Shown as text when given; icon-only otherwise. */
  label?: string;
  /** Toast text after copying (icon-only buttons). */
  successMessage?: string;
}

/** Copies a value and confirms it. */
export function CopyButton({ value, label, successMessage }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    const text = typeof value === "function" ? value() : value;
    if (!(await copyToClipboard(text))) {
      toast.error("Failed to copy to clipboard");
      return;
    }
    if (successMessage) toast.success(successMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  if (label) {
    return (
      <Button size="xs" icon={copied ? Check : Copy} onClick={handleCopy}>
        {copied ? "Copied" : label}
      </Button>
    );
  }
  return (
    <IconButton
      label={copied ? "Copied" : "Copy"}
      icon={copied ? Check : Copy}
      bordered
      onClick={handleCopy}
    />
  );
}
