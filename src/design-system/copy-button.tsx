import { useEffect, useState } from "react";
import { copyToClipboard } from "@/util/clipboard";
import { Button } from "./button";
import { IconButton } from "./icon-button";
import { toast } from "./toast";

interface CopyButtonProps {
  value: string | (() => string);
  /** What is copied, for the accessible name and the toast ("Copy {label}"). */
  label?: string;
  /** Show the word "Copy" next to the icon. */
  showText?: boolean;
}

export function CopyButton({ value, label, showText }: CopyButtonProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  const handleCopy = async () => {
    const text = typeof value === "function" ? value() : value;
    if (await copyToClipboard(text)) {
      setCopied(true);
    } else {
      toast.error("Failed to copy to clipboard");
    }
  };

  const name = label ? `Copy ${label}` : "Copy";
  if (showText) {
    return (
      <Button
        icon={copied ? "tick" : "duplicate"}
        onClick={handleCopy}
        aria-label={name}
      >
        {copied ? "Copied" : "Copy"}
      </Button>
    );
  }
  return (
    <IconButton
      label={copied ? "Copied" : name}
      icon={copied ? "tick" : "duplicate"}
      onClick={handleCopy}
    />
  );
}
