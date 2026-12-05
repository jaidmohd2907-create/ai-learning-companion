import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { cn } from "../../utils/cn";

export interface DropdownItem {
  value: string;
  label: string;
  subtitle?: string;
  badge?: ReactNode;
}

interface Props {
  items: DropdownItem[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  className?: string;
}

/** Modern glassmorphic dropdown menu with keyboard navigation and outside-click close. */
export function Dropdown({
  items,
  value,
  onChange,
  ariaLabel,
  placeholder = "Select an option",
  className,
}: Props) {
  const [open, setOpen] = useState(false);
  const [focusIdx, setFocusIdx] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const selected = items.find((i) => i.value === value) ?? null;

  useEffect(() => {
    if (!open) return;
    const idx = items.findIndex((i) => i.value === value);
    setFocusIdx(idx >= 0 ? idx : 0);

    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open, items, value]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setFocusIdx((i) => (i + 1) % items.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setFocusIdx((i) => (i - 1 + items.length) % items.length);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      const target = items[focusIdx];
      if (target) {
        onChange(target.value);
        setOpen(false);
      }
    }
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={handleKeyDown}
        className="edu-input flex w-full cursor-pointer items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm font-medium"
      >
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate" style={{ color: "var(--text)" }}>
            {selected ? selected.label : placeholder}
          </span>
          {selected?.badge && <span className="hidden shrink-0 sm:inline-flex">{selected.badge}</span>}
        </span>
        <ChevronDown
          className={cn(
            "h-4 w-4 shrink-0 transition-transform duration-200",
            open && "rotate-180",
          )}
          style={{ color: "var(--text-muted)" }}
          aria-hidden="true"
        />
      </button>

      <AnimatePresence>
        {open && (
          <motion.ul
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.16, ease: "easeOut" }}
            className="absolute left-0 right-0 z-50 mt-2 max-h-72 overflow-y-auto rounded-xl border p-1.5 backdrop-blur-xl"
            style={{
              backgroundColor: "var(--surface-elevated)",
              borderColor: "var(--border-strong)",
              boxShadow: "var(--shadow-lg)",
            }}
          >
            {items.map((item, idx) => {
              const isSelected = item.value === value;
              const isFocused = idx === focusIdx;
              return (
                <li
                  key={item.value}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setFocusIdx(idx)}
                  onClick={() => {
                    onChange(item.value);
                    setOpen(false);
                  }}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm transition-colors"
                  style={{
                    backgroundColor: isSelected
                      ? "var(--brand-soft)"
                      : isFocused
                        ? "var(--surface-hover)"
                        : "transparent",
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className="truncate font-semibold"
                        style={{ color: isSelected ? "var(--brand-text)" : "var(--text)" }}
                      >
                        {item.label}
                      </span>
                      {item.badge}
                    </div>
                    {item.subtitle && (
                      <p className="mt-0.5 truncate text-xs" style={{ color: "var(--text-muted)" }}>
                        {item.subtitle}
                      </p>
                    )}
                  </div>
                  {isSelected && (
                    <Check
                      className="h-4 w-4 shrink-0"
                      style={{ color: "var(--brand)" }}
                      aria-hidden="true"
                    />
                  )}
                </li>
              );
            })}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
