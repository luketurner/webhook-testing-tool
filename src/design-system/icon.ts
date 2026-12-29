import type { ComponentType, SVGProps } from "react";

/** Any lucide-react icon (or compatible SVG component). */
export type Icon = ComponentType<SVGProps<SVGSVGElement> & { size?: number }>;
