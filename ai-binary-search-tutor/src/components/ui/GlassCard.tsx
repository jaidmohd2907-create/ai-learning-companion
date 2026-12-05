import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

export interface GlassCardProps {
  children: ReactNode;
  className?: string;
  elevated?: boolean;
  hoverable?: boolean;
  as?: "div" | "section" | "article" | "aside";
  "aria-labelledby"?: string;
  "aria-label"?: string;
  style?: React.CSSProperties;
}

/** Glassmorphism card with luminous hairline border and subtle motion lift. */
export function GlassCard({
  children,
  className,
  elevated = false,
  hoverable = false,
  as = "div",
  style,
  ...ariaProps
}: GlassCardProps) {
  const baseClass = cn(
    elevated ? "glass-card-elevated" : "glass-card",
    hoverable && "glass-card-hover",
    className,
  );

  if (hoverable) {
    const MotionComp = motion[as];
    return (
      <MotionComp
        whileHover={{ y: -2 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
        className={baseClass}
        style={style}
        {...ariaProps}
      >
        {children}
      </MotionComp>
    );
  }

  const Tag = as;
  return (
    <Tag className={baseClass} style={style} {...ariaProps}>
      {children}
    </Tag>
  );
}
