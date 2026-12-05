import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "../../utils/cn";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "emerald" | "danger";
export type ButtonSize = "xs" | "sm" | "md";

export interface GradientButtonProps
  extends Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"
  > {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  xs: "px-2.5 py-1.5 text-xs gap-1.5 rounded-lg",
  sm: "px-3.5 py-2 text-xs sm:text-sm gap-2 rounded-xl",
  md: "px-4 py-2.5 text-sm gap-2 rounded-xl",
};

/** Premium interactive button with gradient/glass styling and press spring. */
export function GradientButton({
  variant = "primary",
  size = "md",
  loading = false,
  leftIcon,
  rightIcon,
  disabled,
  className,
  children,
  type = "button",
  style,
  ...rest
}: GradientButtonProps) {
  const isDisabled = disabled || loading;

  const variantClass =
    variant === "primary"
      ? "btn-gradient"
      : variant === "secondary"
        ? "btn-glass"
        : variant === "ghost"
          ? "rounded-xl font-semibold transition-colors hover:bg-[var(--surface-hover)] disabled:opacity-45 disabled:cursor-not-allowed"
          : variant === "emerald"
            ? "rounded-xl border font-semibold transition-all disabled:opacity-45 disabled:cursor-not-allowed"
            : "rounded-xl border font-semibold text-white transition-all disabled:opacity-45 disabled:cursor-not-allowed";

  const variantStyle: React.CSSProperties | undefined =
    variant === "ghost"
      ? { color: "var(--text-secondary)", ...style }
      : variant === "emerald"
        ? {
            backgroundColor: "var(--found-bg)",
            borderColor: "var(--found-border)",
            color: "var(--found-text)",
            ...style,
          }
        : variant === "danger"
          ? {
              backgroundColor: "var(--danger-chip)",
              borderColor: "rgba(255,255,255,0.14)",
              ...style,
            }
          : style;

  return (
    <motion.button
      type={type}
      disabled={isDisabled}
      whileHover={isDisabled ? undefined : { y: -1 }}
      whileTap={isDisabled ? undefined : { scale: 0.97 }}
      transition={{ duration: 0.14, ease: "easeOut" }}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center whitespace-nowrap select-none",
        variantClass,
        SIZE_CLASSES[size],
        className,
      )}
      style={variantStyle}
      {...rest}
    >
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : (
        leftIcon && <span className="inline-flex shrink-0 items-center">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!loading && rightIcon && <span className="inline-flex shrink-0 items-center">{rightIcon}</span>}
    </motion.button>
  );
}
