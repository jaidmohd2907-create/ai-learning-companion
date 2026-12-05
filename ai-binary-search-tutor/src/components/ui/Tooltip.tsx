import { AnimatePresence, motion } from "framer-motion";
import { useId, useState, type ReactNode } from "react";
import { cn } from "../../utils/cn";

interface Props {
  content: string;
  children: ReactNode;
  side?: "top" | "bottom";
  className?: string;
}

/** Accessible hover/focus interactive tooltip with smooth pop transition. */
export function Tooltip({ content, children, side = "top", className }: Props) {
  const [open, setOpen] = useState(false);
  const id = useId();

  return (
    <span
      className={cn("relative inline-flex items-center", className)}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      aria-describedby={open ? id : undefined}
    >
      {children}
      <AnimatePresence>
        {open && (
          <motion.span
            id={id}
            role="tooltip"
            initial={{ opacity: 0, y: side === "top" ? 4 : -4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: side === "top" ? 4 : -4, scale: 0.96 }}
            transition={{ duration: 0.14, ease: "easeOut" }}
            className={cn(
              "pointer-events-none absolute left-1/2 z-50 w-max max-w-[230px] -translate-x-1/2 rounded-lg border px-2.5 py-1.5 text-center text-[11px] font-medium leading-snug shadow-lg",
              side === "top" ? "bottom-full mb-2" : "top-full mt-2",
            )}
            style={{
              backgroundColor: "var(--surface-elevated)",
              borderColor: "var(--border-strong)",
              color: "var(--text)",
              boxShadow: "var(--shadow-md)",
            }}
          >
            {content}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}
