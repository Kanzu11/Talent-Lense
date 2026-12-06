import clsx from "clsx";
import type { HTMLAttributes } from "react";

export interface GlassPanelProps extends HTMLAttributes<HTMLDivElement> {
  as?: "div" | "section" | "aside" | "header";
}

export function GlassPanel({
  as: Tag = "div",
  className,
  children,
  ...rest
}: GlassPanelProps) {
  return (
    <Tag className={clsx("liquid-glass rounded-2xl", className)} {...rest}>
      {children}
    </Tag>
  );
}

