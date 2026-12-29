import { Icon as BpIcon, type IconName } from "@blueprintjs/core";

export type { IconName };

interface IconProps {
  icon: IconName;
  size?: number;
  /** Omit for decorative icons next to text. */
  label?: string;
  className?: string;
}

export function Icon({ icon, size = 14, label, className }: IconProps) {
  return (
    <BpIcon
      icon={icon}
      size={size}
      title={label}
      aria-hidden={label ? undefined : true}
      className={className}
    />
  );
}
